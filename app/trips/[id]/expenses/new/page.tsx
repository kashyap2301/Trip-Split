"use client";

import { ArrowLeft, Minus, Plus } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Button, Card, Input, Skeleton, WaveHeader } from "@/components";
import { getCurrentUser } from "@/lib/auth";
import { eligibleMembers, equalSplit, validateExactSplit, type Member } from "@/lib/logic";
import { formatPaise, formatRupeeInput } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type DbMember = Member & { userId: string; role: "admin" | "member"; name: string };
type Trip = { id: string; name: string; start_date: string; status: "active" | "closed" };
type Category = "stay" | "food" | "transport" | "activities" | "shopping" | "other";
const categories: Category[] = ["stay", "food", "transport", "activities", "shopping", "other"];

function localDate(date: Date): string {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}

function expenseTime(date: string): string {
  const now = new Date();
  const today = localDate(now);
  const time = date === today ? String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0") : "12:00";
  return new Date(date + "T" + time).toISOString();
}

function dayNumber(start: string | Date, value: string | Date): number {
  const startDate = start instanceof Date ? new Date(start.getTime()) : new Date(start + "T00:00:00");
  const valueDate = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Math.max(1, Math.floor((valueDate.getTime() - startDate.getTime()) / 86400000) + 1);
}

function asDate(value: string | Date): Date {
  return value instanceof Date ? new Date(value.getTime()) : new Date(value);
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "We couldn't load this trip.";
}

export default function AddExpensePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<DbMember[]>([]);
  const [paidBy, setPaidBy] = useState("");
  const [admin, setAdmin] = useState(false);
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>("food");
  const [date, setDate] = useState(localDate(new Date()));
  const [selected, setSelected] = useState<string[]>([]);
  const [forced, setForced] = useState<string[]>([]);
  const [exact, setExact] = useState<Record<string, number>>({});
  const [split, setSplit] = useState<"equal" | "exact">("equal");
  const [fixed, setFixed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const user = await getCurrentUser();
        if (!user) { router.replace("/login"); return; }
        const supabase = getSupabase();
        const tripResult = await supabase.from("trips").select("id, name, start_date, status").eq("id", params.id).single();
        const memberResult = await supabase.from("trip_members").select("id, user_id, role, joined_at, left_at").eq("trip_id", params.id).order("joined_at", { ascending: true });
        if (tripResult.error) throw tripResult.error;
        if (memberResult.error) throw memberResult.error;
        if (!tripResult.data || tripResult.data.status === "closed") { router.replace("/trips/" + params.id + "?tab=expenses"); return; }
        const raw = (memberResult.data || []) as Array<{ id: string; user_id: string; role: "admin" | "member"; joined_at: string; left_at: string | null }>;
        const ids = raw.map((item) => item.user_id);
        const profiles = ids.length ? await supabase.from("profiles").select("id, name").in("id", ids) : { data: [], error: null };
        if (profiles.error) throw profiles.error;
        const names = new Map(((profiles.data || []) as Array<{ id: string; name: string | null }>).map((item) => [item.id, item.name || "Traveller"]));
        const loaded = raw.map((item) => ({ id: item.id, userId: item.user_id, role: item.role, name: names.get(item.user_id) || "Traveller", joinedAt: item.joined_at, leftAt: item.left_at }));
        const current = loaded.find((item) => item.userId === user.id);
        if (!current) throw new Error("You are not a member of this trip.");
        if (!mounted) return;
        setTrip(tripResult.data as Trip);
        setMembers(loaded);
        setPaidBy(current.id);
        setAdmin(current.role === "admin");
        setLoading(false);
      } catch (loadError) {
        if (mounted) { setError(errorText(loadError)); setLoading(false); }
      }
    }
    void load();
    return () => { mounted = false; };
  }, [params.id, router]);

  const amountPaise = Math.round((Number(amount) || 0) * 100);
  const eligible = useMemo(() => eligibleMembers(members, expenseTime(date)), [members, date]);
  const eligibleIds = new Set(eligible.map((item) => item.id));

  useEffect(() => {
    setSelected(eligible.map((item) => item.id));
    setForced([]);
  }, [date, members]);

  const equalShares = amountPaise > 0 && selected.length > 0 ? equalSplit(amountPaise, selected) : {};
  const selectedExact = Object.fromEntries(selected.map((id) => [id, exact[id] || 0]));
  const exactValidation = validateExactSplit(amountPaise, selectedExact);
  const shares = split === "equal" ? equalShares : selectedExact;

  function toggleSelected(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function toggleForced(id: string) {
    setForced((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      setSelected((items) => next.includes(id) ? [...new Set(items.concat(id))] : items.filter((item) => item !== id));
      return next;
    });
  }

  function changeExact(id: string, delta: number) {
    setExact((current) => ({ ...current, [id]: Math.max(0, (current[id] || 0) + delta) }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trip || !title.trim() || amountPaise <= 0 || selected.length === 0) { setError("Enter an amount, title, and at least one person."); return; }
    if (split === "exact" && !exactValidation.ok) { setError("Exact shares must add up to the total."); return; }
    setSaving(true);
    setError("");
    setDetail("");
    const supabase = getSupabase();
    const shareRows = selected.map((id) => ({ member_id: id, share_paise: shares[id] || 0, force_included: forced.includes(id) }));
    const result = await supabase.rpc("add_expense", { p_trip: trip.id, p_title: title.trim(), p_amount_paise: amountPaise, p_category: category, p_expense_at: expenseTime(date), p_paid_by: paidBy, p_split_type: split, p_is_fixed: fixed, p_shares: shareRows });
    setSaving(false);
    if (result.error) { setError("We couldn't save that expense."); setDetail(result.error.message); return; }
    router.replace("/trips/" + trip.id + "?tab=expenses");
  }

  if (loading) return <main className="min-h-screen bg-bg p-6"><Skeleton className="mx-auto mt-10 h-64 max-w-3xl" /></main>;
  if (error && !trip) return <main className="min-h-screen bg-bg px-6 py-12 text-ink"><Card className="mx-auto max-w-3xl text-center"><h1 className="text-xl font-semibold">Unable to add expense</h1><p className="mt-2 break-words text-sm text-ink/65">{error}</p><Button className="mt-6 w-full" onClick={() => window.location.reload()}>Try again</Button></Card></main>;
  if (!trip) return null;

  return (
    <main className="min-h-screen bg-bg pb-10 text-ink">
      <WaveHeader compact />
      <section className="mx-auto max-w-3xl px-6 pb-8">
        <button
          type="button"
          onClick={() => router.back()}
          className="-mt-3 mb-5 flex items-center gap-2 text-sm font-medium text-teal"
        >
          <ArrowLeft size={18} /> Expenses
        </button>
        <Card>
          <h1 className="text-3xl font-semibold">Add expense</h1>
          <form onSubmit={save} className="mt-6 space-y-5">
            <Input
              label="Amount (₹)"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="text-3xl font-semibold"
            />
            <Input
              label="Title"
              placeholder="Guesthouse"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <label className="block text-sm font-medium">
              Category
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value as Category)}
                className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-3"
              >
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item[0].toUpperCase() + item.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <Input
              label="Date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
            <label className="block text-sm font-medium">
              Paid by
              <select
                value={paidBy}
                onChange={(event) => setPaidBy(event.target.value)}
                className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-3"
              >
                {members
                  .filter((item) => !item.leftAt)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
            <div>
              <div className="flex rounded-xl bg-cream p-1">
                <button
                  type="button"
                  onClick={() => setSplit("equal")}
                  className={
                    split === "equal"
                      ? "flex-1 rounded-lg bg-bg py-2 text-sm font-semibold text-teal"
                      : "flex-1 py-2 text-sm text-ink/60"
                  }
                >
                  Equal
                </button>
                <button
                  type="button"
                  onClick={() => setSplit("exact")}
                  className={
                    split === "exact"
                      ? "flex-1 rounded-lg bg-bg py-2 text-sm font-semibold text-teal"
                      : "flex-1 py-2 text-sm text-ink/60"
                  }
                >
                  Exact
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {members.map((member) => {
                  const isEligible = eligibleIds.has(member.id);
                  const isSelected = selected.includes(member.id);
                  const isForced = forced.includes(member.id);
                  const joinedLater =
                    asDate(member.joinedAt).getTime() >
                    new Date(expenseTime(date)).getTime();

                  return (
                    <div
                      key={member.id}
                      className={
                        isEligible || isForced
                          ? "rounded-xl bg-white p-3"
                          : "rounded-xl bg-ink/5 p-3 opacity-60"
                      }
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={!isEligible && !isForced}
                          onChange={() => toggleSelected(member.id)}
                        />
                        <span className="flex-1 text-sm font-medium">
                          {member.name}
                        </span>
                        {isSelected ? (
                          <span className="text-sm font-semibold">
                            {formatRupeeInput(shares[member.id] || 0)}
                          </span>
                        ) : null}
                      </div>
                      {!isEligible && !isForced ? (
                        <p className="mt-1 text-xs text-ink/55">
                          {joinedLater
                            ? "Joined Day " +
                              dayNumber(trip.start_date, member.joinedAt)
                            : "Left Day " +
                              dayNumber(
                                trip.start_date,
                                member.leftAt || expenseTime(date)
                              )}
                        </p>
                      ) : null}
                      {!isEligible && admin ? (
                        <button
                          type="button"
                          onClick={() => toggleForced(member.id)}
                          className="mt-2 text-xs font-semibold text-teal"
                        >
                          {isForced
                            ? "Remove include anyway"
                            : "Include anyway"}
                        </button>
                      ) : null}
                      {isSelected && split === "exact" ? (
                        <div className="mt-2 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => changeExact(member.id, -1000)}
                            className="rounded-full bg-cream p-2"
                            aria-label="Decrease"
                          >
                            <Minus size={15} />
                          </button>
                          <span>{formatRupeeInput(exact[member.id] || 0)}</span>
                          <button
                            type="button"
                            onClick={() => changeExact(member.id, 1000)}
                            className="rounded-full bg-cream p-2"
                            aria-label="Increase"
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-sm text-ink/65">
                {split === "equal"
                  ? amountPaise > 0 && selected.length
                    ? formatPaise(equalShares[selected[0]] || 0) +
                      " each · " +
                      selected.length +
                      " people"
                    : "Select people to split with"
                  : "Remaining " +
                    formatPaise(exactValidation.remainingPaise)}
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={fixed}
                onChange={(event) => setFixed(event.target.checked)}
              />{" "}
              Fixed/prebooked cost
            </label>
            {error ? (
              <div role="alert" className="text-sm text-brick">
                <p>{error}</p>
                {detail ? (
                  <p className="mt-1 break-words text-xs text-ink/60">
                    {detail}
                  </p>
                ) : null}
              </div>
            ) : null}
            <Button
              type="submit"
              className="w-full"
              loading={saving}
              disabled={split === "exact" && !exactValidation.ok}
            >
              Save expense
            </Button>
          </form>
        </Card>
      </section>
    </main>
  );
}
