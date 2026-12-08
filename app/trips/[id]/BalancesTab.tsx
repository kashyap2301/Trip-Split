"use client";

import { useEffect, useState } from "react";
import { Avatar, Button, Card, Skeleton } from "@/components";
import { formatPaise } from "@/lib/format";
import { displayName } from "@/lib/display";
import { computeBalances } from "@/lib/logic";
import { getSupabase } from "@/lib/supabase";

type Member = { id: string; name: string };
type Props = { tripId: string; members: Member[] };
type ExpenseRow = { id: string; paid_by: string; amount_paise: number };
type ShareRow = { expense_id: string; member_id: string; share_paise: number };
type SettlementRow = { from_member: string; to_member: string; amount_paise: number };

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "We couldn't load balances.";
}

export function BalancesTab({ tripId, members }: Props) {
  const [balances, setBalances] = useState<Record<string, number> | null>(null);
  const [totalSpent, setTotalSpent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const supabase = getSupabase();
        const expensesResult = await supabase.from("expenses").select("id, paid_by, amount_paise").eq("trip_id", tripId);
        if (expensesResult.error) throw expensesResult.error;
        const expenses = (expensesResult.data || []) as unknown as ExpenseRow[];
        const ids = expenses.map((expense) => expense.id);
        const sharesResult = ids.length
          ? await supabase.from("expense_shares").select("expense_id, member_id, share_paise").in("expense_id", ids)
          : { data: [], error: null };
        const settlementsResult = await supabase.from("settlements_paid").select("from_member, to_member, amount_paise").eq("trip_id", tripId);
        if (sharesResult.error) throw sharesResult.error;
        if (settlementsResult.error) throw settlementsResult.error;
        const shares = (sharesResult.data || []) as unknown as ShareRow[];
        const settlements = (settlementsResult.data || []) as unknown as SettlementRow[];
        const result = computeBalances(
          expenses.map((expense) => ({
            paidBy: expense.paid_by,
            amountPaise: Number(expense.amount_paise),
            shares: shares.filter((share) => share.expense_id === expense.id).map((share) => ({ memberId: share.member_id, sharePaise: Number(share.share_paise) }))
          })),
          members.map((member) => member.id),
          settlements.map((settlement) => ({ from: settlement.from_member, to: settlement.to_member, amountPaise: Number(settlement.amount_paise) }))
        );
        if (!mounted) return;
        setBalances(result);
        setTotalSpent(expenses.reduce((sum, expense) => sum + Number(expense.amount_paise), 0));
        setLoading(false);
      } catch (loadError) {
        if (mounted) { setError(errorText(loadError)); setLoading(false); }
      }
    }
    void load();
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { mounted = false; window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, [members, tripId]);

  if (loading) return <div className="mt-7 space-y-3"><Skeleton className="h-28 w-full" /><Skeleton className="h-20 w-full" /></div>;
  if (error || !balances) return <Card className="mt-7 text-center"><h2 className="font-semibold">Couldn&apos;t load balances</h2><p className="mt-2 break-words text-sm text-ink/65">{error || "No balance data available."}</p><Button className="mt-5 w-full" onClick={() => window.location.reload()}>Try again</Button></Card>;

  const toSettle = Object.values(balances).filter((value) => value > 0).reduce((sum, value) => sum + value, 0);
  return <section className="mt-7"><div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">Balances</h2><span className="text-sm text-ink/60">{members.length} members</span></div><Card className="mt-4 grid grid-cols-2 gap-4 bg-cream"><div><p className="text-xs uppercase tracking-[0.14em] text-ink/55">Total spent</p><p className="mt-1 text-xl font-semibold">{formatPaise(totalSpent)}</p></div><div><p className="text-xs uppercase tracking-[0.14em] text-ink/55">To settle</p><p className="mt-1 text-xl font-semibold text-teal">{formatPaise(toSettle)}</p></div></Card><div className="mt-4 space-y-3">{members.map((member) => { const value = balances[member.id] || 0; return <Card key={member.id} className="flex items-center gap-3"><Avatar name={displayName(member.name)} size="md" /><div><p className="font-semibold">{displayName(member.name)}</p><p className={value > 0 ? "text-sm text-teal" : value < 0 ? "text-sm text-brick" : "text-sm text-ink/55"}>{value > 0 ? "gets back " + formatPaise(value) : value < 0 ? "owes " + formatPaise(Math.abs(value)) : "settled · ₹0"}</p></div></Card>; })}</div></section>;
}
