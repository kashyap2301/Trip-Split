"use client";

import { BedDouble, Car, CircleDollarSign, Coffee, Gamepad2, MoreHorizontal, ShoppingBag, Utensils } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, Chip, Skeleton } from "@/components";
import { formatPaise } from "@/lib/format";
import { displayName } from "@/lib/display";
import { getSupabase } from "@/lib/supabase";

type Member = { id: string; name: string };
type Props = { tripId: string; tripStartDate: string; tripStatus: "active" | "closed"; members: Member[] };
type Expense = { id: string; title: string; amount_paise: number; category: string; expense_at: string; paid_by: string };
type Share = { expense_id: string; member_id: string; share_paise: number };
type Category = "all" | "stay" | "food" | "transport" | "activities" | "shopping" | "other";

const filters: Array<{ value: Category; label: string }> = [
  { value: "all", label: "All" }, { value: "stay", label: "Stay" }, { value: "food", label: "Food" },
  { value: "transport", label: "Transport" }, { value: "activities", label: "Activities" },
  { value: "shopping", label: "Shopping" }, { value: "other", label: "Other" }
];

function dayNumber(start: string, value: string): number {
  return Math.max(1, Math.floor((new Date(value).getTime() - new Date(start + "T00:00:00").getTime()) / 86400000) + 1);
}

function dayLabel(value: string): string {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(value));
}

function categoryIcon(category: string) {
  if (category === "stay") return BedDouble;
  if (category === "food") return Utensils;
  if (category === "transport") return Car;
  if (category === "activities") return Gamepad2;
  if (category === "shopping") return ShoppingBag;
  return category === "other" ? MoreHorizontal : CircleDollarSign;
}

function categoryLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "We couldn't load expenses.";
}

export function ExpensesTab({ tripId, tripStartDate, tripStatus, members }: Props) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [shares, setShares] = useState<Share[]>([]);
  const [filter, setFilter] = useState<Category>("all");
  const [selected, setSelected] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const supabase = getSupabase();
        const { data, error: expenseError } = await supabase.from("expenses").select("id, title, amount_paise, category, expense_at, paid_by").eq("trip_id", tripId).order("expense_at", { ascending: true });
        if (expenseError) throw expenseError;
        const loaded = (data || []) as unknown as Expense[];
        let loadedShares: Share[] = [];
        if (loaded.length) {
          const result = await supabase.from("expense_shares").select("expense_id, member_id, share_paise").in("expense_id", loaded.map((item) => item.id));
          if (result.error) throw result.error;
          loadedShares = (result.data || []) as unknown as Share[];
        }
        if (!mounted) return;
        setExpenses(loaded);
        setShares(loadedShares);
        setLoading(false);
      } catch (loadError) {
        if (mounted) {
          setError(errorText(loadError));
          setLoading(false);
        }
      }
    }
    void load();
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [tripId]);

  const visible = useMemo(() => filter === "all" ? expenses : expenses.filter((item) => item.category === filter), [expenses, filter]);
  const total = expenses.reduce((sum, item) => sum + Number(item.amount_paise), 0);
  const names = new Map(members.map((member) => [member.id, displayName(member.name)]));

  if (loading) return <div className="mt-7 space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>;
  if (error) return <Card className="mt-7 text-center"><h2 className="font-semibold">Couldn't load expenses</h2><p className="mt-2 break-words text-sm text-ink/65">{error}</p><Button className="mt-5 w-full" onClick={() => window.location.reload()}>Try again</Button></Card>;

  return (
    <section className="mt-7 pb-24">
      <div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">Expenses</h2><p className="font-semibold text-teal">{formatPaise(total)} total</p></div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">{filters.map((item) => <button key={item.value} type="button" onClick={() => setFilter(item.value)} className={filter === item.value ? "shrink-0 rounded-full bg-teal px-3 py-2 text-xs font-semibold text-bg" : "shrink-0 rounded-full bg-cream px-3 py-2 text-xs text-ink/70"}>{item.label}</button>)}</div>
      {!visible.length ? <Card className="mt-5 text-center"><Coffee className="mx-auto text-sage" size={36} /><p className="mt-3 font-semibold">No expenses yet</p></Card> : (
        <div className="mt-5 space-y-4">{visible.map((expense, index) => {
          const previous = visible[index - 1];
          const showDay = !previous || dayNumber(tripStartDate, previous.expense_at) !== dayNumber(tripStartDate, expense.expense_at);
          const Icon = categoryIcon(expense.category);
          const count = shares.filter((share) => share.expense_id === expense.id).length;
          return <div key={expense.id}>{showDay ? <h3 className="mb-2 text-sm font-semibold text-ink/60">Day {dayNumber(tripStartDate, expense.expense_at)} <span className="ml-2">{dayLabel(expense.expense_at)}</span></h3> : null}<button type="button" className="w-full text-left" onClick={() => setSelected(expense)}><Card className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream text-teal"><Icon size={18} /></div><div className="min-w-0 flex-1"><p className="truncate font-semibold">{expense.title}</p><Chip className="mt-2 w-fit bg-cream text-[11px] text-ink/70">{categoryLabel(expense.category)}</Chip><p className="mt-1 text-xs text-ink/60">Paid by {names.get(expense.paid_by) || "Traveller"} · split among {count}</p></div><p className="font-semibold">{formatPaise(Number(expense.amount_paise))}</p></Card></button></div>;
        })}</div>
      )}
      {tripStatus === "active" ? <Link href={"/trips/" + tripId + "/expenses/new"} className="fixed bottom-6 right-5 z-20 rounded-full bg-tan px-5 py-3 text-sm font-semibold text-ink shadow-lg">+ Add expense</Link> : null}
      {selected ? <div className="fixed inset-0 z-30 flex items-end bg-ink/30"><div className="max-h-[80vh] w-full overflow-y-auto rounded-t-3xl bg-bg px-6 pb-8 pt-6"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-[0.16em] text-ink/55">Expense</p><h2 className="mt-1 text-2xl font-semibold">{selected.title}</h2></div><button type="button" onClick={() => setSelected(null)} aria-label="Close" className="text-2xl text-ink/60">×</button></div><p className="mt-2 text-sm text-ink/60">Paid by {names.get(selected.paid_by) || "Traveller"} · {formatPaise(Number(selected.amount_paise))}</p><div className="mt-6 space-y-2">{shares.filter((share) => share.expense_id === selected.id).map((share) => <div key={share.member_id} className="flex justify-between rounded-xl bg-cream px-4 py-3"><span>{names.get(share.member_id) || "Traveller"}</span><span className="font-semibold">{formatPaise(Number(share.share_paise))}</span></div>)}</div></div></div> : null}
    </section>
  );
}
