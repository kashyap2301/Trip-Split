"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { ArrowLeft, Download, Share2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, Chip, Skeleton, WaveHeader } from "@/components";
import { computeBalances, simplifyDebts, type Payment } from "@/lib/logic";
import { formatPaise } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";
import { formatTripDates } from "@/lib/trips";
import { displayName } from "@/lib/display";

type Trip = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: "active" | "closed";
};

type Member = {
  id: string;
  name: string;
};

type Expense = {
  id: string;
  title: string;
  amount_paise: number;
  category: string;
  expense_at: string;
  paid_by: string;
};

type Share = {
  expense_id: string;
  member_id: string;
  share_paise: number;
};

type Settlement = {
  from_member: string;
  to_member: string;
  amount_paise: number;
};

type PersonRow = Member & {
  paidPaise: number;
  consumedPaise: number;
  differencePaise: number;
};

type SummaryData = {
  trip: Trip;
  members: Member[];
  expenses: Expense[];
  personRows: PersonRow[];
  categoryData: Array<{ name: string; value: number }>;
  dayData: Array<{ name: string; amount: number }>;
  payments: Payment[];
  totalPaise: number;
};

const categoryNames: Record<string, string> = {
  stay: "Stay",
  food: "Food",
  transport: "Transport",
  activities: "Activities",
  shopping: "Shopping",
  other: "Other"
};

const chartColors = ["#3F6B6B", "#D9A066", "#7F9C7A", "#B5523B", "#20394A", "#A9B58C"];

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "We couldn't load the trip summary.";
}

function dayNumber(startDate: string, value: string): number {
  const start = new Date(startDate + "T00:00:00");
  const date = new Date(value);
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const expenseDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((expenseDay - startDay) / 86400000) + 1;
}

function buildSummary(
  trip: Trip,
  members: Member[],
  expenses: Expense[],
  shares: Share[],
  settlements: Settlement[]
): SummaryData {
  const memberIds = members.map((member) => member.id);
  const sharesByExpense = new Map<string, Share[]>();
  shares.forEach((share) => {
    const existing = sharesByExpense.get(share.expense_id) || [];
    sharesByExpense.set(share.expense_id, [...existing, share]);
  });

  const paidBy = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const consumedBy = new Map<string, number>(memberIds.map((id) => [id, 0]));
  const categoryTotals = new Map<string, number>();

  for (const expense of expenses) {
    paidBy.set(expense.paid_by, (paidBy.get(expense.paid_by) || 0) + Number(expense.amount_paise));
    categoryTotals.set(expense.category, (categoryTotals.get(expense.category) || 0) + Number(expense.amount_paise));
    for (const share of sharesByExpense.get(expense.id) || []) {
      consumedBy.set(share.member_id, (consumedBy.get(share.member_id) || 0) + Number(share.share_paise));
    }
  }

  const settlementsPaid = settlements.map((settlement) => ({
    from: settlement.from_member,
    to: settlement.to_member,
    amountPaise: Number(settlement.amount_paise)
  }));
  const balanceExpenses = expenses.map((expense) => ({
    paidBy: expense.paid_by,
    amountPaise: Number(expense.amount_paise),
    shares: (sharesByExpense.get(expense.id) || []).map((share) => ({
      memberId: share.member_id,
      sharePaise: Number(share.share_paise)
    }))
  }));
  const balances = computeBalances(balanceExpenses, memberIds, settlementsPaid);

  const totalDays = Math.max(
    1,
    Math.floor(
      (new Date(trip.end_date + "T00:00:00").getTime() -
        new Date(trip.start_date + "T00:00:00").getTime()) /
        86400000
    ) + 1
  );
  const dayTotals = Array.from({ length: totalDays }, (_, index) => ({
    name: "Day " + (index + 1),
    amount: 0
  }));
  expenses.forEach((expense) => {
    const day = dayNumber(trip.start_date, expense.expense_at);
    if (day >= 1 && day <= totalDays) {
      dayTotals[day - 1].amount += Number(expense.amount_paise);
    }
  });

  return {
    trip,
    members,
    expenses,
    personRows: members.map((member) => {
      const paidPaise = paidBy.get(member.id) || 0;
      const consumedPaise = consumedBy.get(member.id) || 0;
      return {
        ...member,
        paidPaise,
        consumedPaise,
        differencePaise: paidPaise - consumedPaise
      };
    }),
    categoryData: [...categoryTotals.entries()].map(([category, value]) => ({
      name: categoryNames[category] || category,
      value
    })),
    dayData: dayTotals,
    payments: simplifyDebts(balances),
    totalPaise: expenses.reduce((sum, expense) => sum + Number(expense.amount_paise), 0)
  };
}

export default function TripSummaryPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [markingPayment, setMarkingPayment] = useState("");

  useEffect(() => {
    let mounted = true;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const supabase = getSupabase();
        const tripResult = await supabase
          .from("trips")
          .select("id, name, start_date, end_date, status")
          .eq("id", params.id)
          .single();
        if (tripResult.error) throw tripResult.error;
        if (!tripResult.data) throw new Error("Trip not found.");
        const trip = tripResult.data as Trip;
        if (trip.status === "active") {
          router.replace("/trips/" + params.id);
          return;
        }

        const membersResult = await supabase
          .from("trip_members")
          .select("id, user_id")
          .eq("trip_id", params.id)
          .order("joined_at", { ascending: true });
        if (membersResult.error) throw membersResult.error;

        const rawMembers = (membersResult.data || []) as Array<{ id: string; user_id: string }>;
        const userIds = rawMembers.map((member) => member.user_id);
        const profilesResult = userIds.length
          ? await supabase.from("profiles").select("id, name").in("id", userIds)
          : { data: [], error: null };
        if (profilesResult.error) throw profilesResult.error;
        const names = new Map(
          ((profilesResult.data || []) as Array<{ id: string; name: string | null }>).map((profile) => [
            profile.id,
            profile.name || "Traveller"
          ])
        );
        const members = rawMembers.map((member) => ({
          id: member.id,
          name: displayName(names.get(member.user_id))
        }));

        const expensesResult = await supabase
          .from("expenses")
          .select("id, title, amount_paise, category, expense_at, paid_by")
          .eq("trip_id", params.id)
          .order("expense_at", { ascending: true });
        if (expensesResult.error) throw expensesResult.error;
        const expenses = (expensesResult.data || []) as unknown as Expense[];
        const expenseIds = expenses.map((expense) => expense.id);
        const sharesResult = expenseIds.length
          ? await supabase.from("expense_shares").select("expense_id, member_id, share_paise").in("expense_id", expenseIds)
          : { data: [], error: null };
        if (sharesResult.error) throw sharesResult.error;

        const settlementsResult = await supabase
          .from("settlements_paid")
          .select("from_member, to_member, amount_paise")
          .eq("trip_id", params.id);
        if (settlementsResult.error) throw settlementsResult.error;

        const data = buildSummary(
          trip,
          members,
          expenses,
          (sharesResult.data || []) as unknown as Share[],
          (settlementsResult.data || []) as unknown as Settlement[]
        );
        if (mounted) {
          setSummary(data);
          setLoading(false);
        }
      } catch (loadError) {
        if (mounted) {
          setError(errorMessage(loadError));
          setLoading(false);
        }
      }
    }

    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") setRefreshKey((value) => value + 1);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [params.id, refreshKey, router]);

  async function markPaid(payment: Payment) {
    if (!summary) return;
    const key = payment.from + "-" + payment.to + "-" + payment.amountPaise;
    setMarkingPayment(key);
    const supabase = getSupabase();
    const result = await supabase.rpc("mark_settlement_paid", {
      p_trip: summary.trip.id,
      p_from: payment.from,
      p_to: payment.to,
      p_amount_paise: payment.amountPaise
    });
    setMarkingPayment("");
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setRefreshKey((value) => value + 1);
  }

  function downloadSummary() {
    if (!summary) return;
    const lines = [
      "Trip Summary - " + summary.trip.name,
      "Dates," + formatTripDates(summary.trip.start_date, summary.trip.end_date),
      "",
      "Person,Paid,Consumed,Difference",
      ...summary.personRows.map((row) =>
        [row.name, row.paidPaise, row.consumedPaise, row.differencePaise].join(",")
      ),
      "",
      "Settlement plan",
      ...summary.payments.map((payment) => payment.from + " pays -> " + payment.to + "," + payment.amountPaise)
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = summary.trip.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() + "-summary.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function shareSummary() {
    if (!summary) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: summary.trip.name + " summary", url });
        return;
      }
    } catch {
      // Fall back to copying when sharing is unavailable or cancelled.
    }
    await navigator.clipboard.writeText(url);
    setError("Summary link copied.");
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-bg p-6">
        <div className="mx-auto max-w-md space-y-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </main>
    );
  }

  if (error || !summary) {
    return (
      <main className="min-h-screen bg-bg px-6 py-12 text-ink">
        <Card className="mx-auto max-w-md text-center">
          <h1 className="text-xl font-semibold">Summary unavailable</h1>
          <p className="mt-2 break-words text-sm text-ink/65">{error || "We couldn't load the summary."}</p>
          <Button className="mt-6 w-full" onClick={() => setRefreshKey((value) => value + 1)}>
            Try again
          </Button>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg pb-10 text-ink">
      <WaveHeader compact />
      <section className="mx-auto max-w-3xl px-6 pb-10">
        <button type="button" onClick={() => router.push("/trips/" + summary.trip.id)} className="-mt-3 mb-5 flex items-center gap-2 text-sm font-medium text-teal">
          <ArrowLeft size={18} /> Trip
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-ink/60">{formatTripDates(summary.trip.start_date, summary.trip.end_date)}</p>
            <h1 className="mt-1 text-3xl font-semibold">Trip Summary</h1>
            <p className="mt-1 font-medium text-ink/75">{displayName(summary.trip.name)}</p>
          </div>
          <Chip className="bg-ink/10 text-ink/65">Closed</Chip>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={downloadSummary}><Download size={17} /> Download summary</Button>
          <Button variant="outline" onClick={() => void shareSummary()}><Share2 size={17} /> Share</Button>
        </div>

        <Card className="mt-6 bg-cream">
          <p className="text-xs uppercase tracking-[0.16em] text-ink/55">Total trip cost</p>
          <div className="mt-2 flex items-end justify-between gap-3">
            <p className="text-3xl font-semibold">{formatPaise(summary.totalPaise)}</p>
            <p className="text-sm text-ink/60">{summary.expenses.length} expenses</p>
          </div>
        </Card>

        <h2 className="mt-8 text-xl font-semibold">Per-person spend</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summary.personRows.map((row) => (
            <Card key={row.id} className="min-w-0 overflow-visible">
              <p className="truncate font-semibold">{row.name}</p>
              <p className="mt-2 text-sm text-ink/60">Consumed</p>
              <p className="text-lg font-semibold text-teal">{formatPaise(row.consumedPaise)}</p>
            </Card>
          ))}
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="text-xl font-semibold">Category breakdown</h2>
            {summary.categoryData.length ? (
              <>
                <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={summary.categoryData.length > 1 ? 2 : 0}
                    >
                      {summary.categoryData.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}
                    </Pie>
                    <Tooltip formatter={(value) => formatPaise(Number(value))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-2 text-sm">
                {summary.categoryData.map((item, index) => {
                  const percentage = summary.totalPaise > 0
                    ? Math.round((item.value / summary.totalPaise) * 100)
                    : 0;
                  return (
                    <li key={item.name} className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                        {item.name}
                      </span>
                      <span className="text-ink/65">{percentage}% · {formatPaise(item.value)}</span>
                    </li>
                  );
                })}
              </ul>
              </>
            ) : <p className="mt-4 text-sm text-ink/60">No expenses recorded.</p>}
          </Card>

          <Card>
            <h2 className="text-xl font-semibold">Day-wise spending</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.dayData} margin={{ top: 24, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d7cbb7" />
                  <XAxis dataKey="name" />
                  <YAxis
                    domain={[0, Math.max(1, ...summary.dayData.map((item) => item.amount))]}
                    allowDecimals={false}
                    tickFormatter={(value: number) => "₹" + Math.round(value / 100)}
                  />
                  <Tooltip formatter={(value) => formatPaise(Number(value))} />
                  <Bar dataKey="amount" fill="#3F6B6B" radius={[5, 5, 0, 0]}>
                    <LabelList dataKey="amount" position="top" formatter={(value: number | string) => formatPaise(Number(value))} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="mt-8 overflow-x-auto">
          <Card className="min-w-[520px]">
            <h2 className="text-xl font-semibold">Paid vs Consumed</h2>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="border-b border-ink/10 text-ink/55">
                <tr><th className="pb-3 pr-4 font-medium">Person</th><th className="pb-3 pr-4 font-medium">Paid</th><th className="pb-3 pr-4 font-medium">Consumed</th><th className="pb-3 font-medium">Net</th></tr>
              </thead>
              <tbody>
                {summary.personRows.map((row) => (
                  <tr key={row.id} className="border-b border-ink/5 last:border-0">
                    <td className="py-3 pr-4 font-medium">{row.name}</td>
                    <td className="py-3 pr-4">{formatPaise(row.paidPaise)}</td>
                    <td className="py-3 pr-4">{formatPaise(row.consumedPaise)}</td>
                    <td className={row.differencePaise >= 0 ? "py-3 text-teal" : "py-3 text-brick"}>{formatPaise(row.differencePaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>

        <Card className="mt-8">
          <h2 className="text-xl font-semibold">Settlement plan</h2>
          {!summary.payments.length ? (
            <p className="mt-4 font-medium text-teal">All settled</p>
          ) : (
            <div className="mt-4 space-y-3">
              {summary.payments.map((payment) => {
                const key = payment.from + "-" + payment.to + "-" + payment.amountPaise;
                const from = summary.members.find((member) => member.id === payment.from);
                const to = summary.members.find((member) => member.id === payment.to);
                return (
                  <div key={key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream px-4 py-3">
                    <div>
                      <p className="font-semibold">{displayName(from?.name)} pays → {displayName(to?.name)}</p>
                      <p className="mt-1 text-sm text-teal">{formatPaise(payment.amountPaise)}</p>
                    </div>
                    <Button className="min-h-10 px-3 text-xs" loading={markingPayment === key} onClick={() => void markPaid(payment)}>
                      Mark as paid
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </section>
    </main>
  );
}
