"use client";

import type { User } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Clock3,
  Copy,
  LockKeyhole,
  Share2,
  X
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import {
  Avatar,
  Button,
  Card,
  Chip,
  Input,
  Skeleton,
  WaveHeader
} from "@/components";
import { getCurrentUser } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { formatTripDates } from "@/lib/trips";
import { displayName } from "@/lib/display";
import { BalancesTab } from "./BalancesTab";
import { ExpensesTab } from "./ExpensesTab";
import { RouteTab } from "@/app/trips/[id]/RouteTab";

type Tab = "route" | "expenses" | "balances" | "members";

type TripDetails = {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  status: "active" | "closed";
  join_code: string;
  created_by: string;
};

type MemberRow = {
  id: string;
  trip_id: string;
  user_id: string;
  role: "admin" | "member";
  joined_at: string;
  left_at: string | null;
  name: string;
};

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(new Date(value));
}

function timeLabel(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function dayNumber(startDate: string, value: string): number {
  const start = new Date(`${startDate}T00:00:00`).getTime();
  const date = new Date(value).getTime();
  return Math.max(1, Math.floor((date - start) / 86400000) + 1);
}

function localDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function localTimeValue(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "We couldn't load this trip.";
}

function TripPageContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab: Tab =
    rawTab === "expenses" || rawTab === "balances" || rawTab === "members"
      ? rawTab
      : "route";

  const [user, setUser] = useState<User | null>(null);
  const [trip, setTrip] = useState<TripDetails | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedMember, setSelectedMember] = useState<MemberRow | null>(null);
  const [leftDate, setLeftDate] = useState("");
  const [leftTime, setLeftTime] = useState("");
  const [markingLeft, setMarkingLeft] = useState(false);
  const [closeDialog, setCloseDialog] = useState(false);
  const [closingTrip, setClosingTrip] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadTrip() {
      setLoading(true);
      setError("");

      try {
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          router.replace("/login");
          return;
        }

        const supabase = getSupabase();
        const [{ data: tripData, error: tripError }, { data: memberData, error: memberError }] =
          await Promise.all([
            supabase
              .from("trips")
              .select("id, name, origin, destination, start_date, end_date, status, join_code, created_by")
              .eq("id", params.id)
              .single(),
            supabase
              .from("trip_members")
              .select("id, trip_id, user_id, role, joined_at, left_at")
              .eq("trip_id", params.id)
              .order("joined_at", { ascending: true })
          ]);

        if (tripError) throw tripError;
        if (memberError) throw memberError;
        if (!tripData) throw new Error("Trip not found.");

        const rawMembers = (memberData ?? []) as Array<Omit<MemberRow, "name">>;
        const userIds = [...new Set(rawMembers.map((member) => member.user_id))];
        const { data: profileData, error: profileError } = userIds.length
          ? await supabase.from("profiles").select("id, name").in("id", userIds)
          : { data: [], error: null };

        if (profileError) throw profileError;

        const names = new Map(
          ((profileData ?? []) as Array<{ id: string; name: string | null }>).map((profile) => [
            profile.id,
            profile.name || "Traveller"
          ])
        );

        if (!mounted) return;
        setUser(currentUser);
        setTrip(tripData as TripDetails);
        setMembers(rawMembers.map((member) => ({
          ...member,
          name: displayName(names.get(member.user_id))
        })));
        setLoading(false);
      } catch (loadError) {
        if (!mounted) return;
        setError(errorMessage(loadError));
        setLoading(false);
      }
    }

    void loadTrip();

    function refreshOnFocus() {
      if (document.visibilityState === "visible") setRefreshKey((value) => value + 1);
    }

    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);

    return () => {
      mounted = false;
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [params.id, refreshKey, router]);

  async function copyText(value: string, message: string) {
    await navigator.clipboard.writeText(value);
    setNotice(message);
  }

  async function handleShare() {
    if (!trip) return;
    const url = `${window.location.origin}/join/${trip.join_code}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `Join ${trip.name}`,
          text: "Join my Trip split trip",
          url
        });
        setNotice("Share link ready.");
        return;
      }
    } catch {
      return;
    }

    await copyText(url, "Share link copied.");
  }

  function openMarkSheet(member: MemberRow) {
    const now = new Date();
    setSelectedMember(member);
    setLeftDate(localDateValue(now));
    setLeftTime(localTimeValue(now));
    setNotice("");
  }

  async function handleMarkLeft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedMember || !leftDate || !leftTime) return;

    setMarkingLeft(true);
    const supabase = getSupabase();
    const { error: rpcError } = await supabase.rpc("mark_member_left", {
      p_member: selectedMember.id,
      p_left_at: new Date(`${leftDate}T${leftTime}`).toISOString()
    });
    setMarkingLeft(false);

    if (rpcError) {
      setNotice("Couldn't complete that action.\n" + rpcError.message);
      return;
    }

    setSelectedMember(null);
    setRefreshKey((value) => value + 1);
  }

  async function handleCloseTrip() {
    if (!trip) return;

    setClosingTrip(true);
    const supabase = getSupabase();
    const { error: rpcError } = await supabase.rpc("close_trip", { p_trip: trip.id });
    setClosingTrip(false);

    if (rpcError) {
      setNotice("Couldn't complete that action.\n" + rpcError.message);
      return;
    }

    setCloseDialog(false);
    router.replace(`/trips/${trip.id}/summary`);
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-bg p-6">
        <div className="mx-auto max-w-3xl space-y-4">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      </main>
    );
  }

  if (error || !trip || !user) {
    return (
      <main className="min-h-screen bg-bg px-6 py-12 text-ink">
        <Card className="mx-auto max-w-3xl text-center">
          <h1 className="text-xl font-semibold">Trip unavailable</h1>
          <p className="mt-2 break-words text-sm text-ink/65">{error || "We couldn't load this trip."}</p>
          <Button className="mt-6 w-full" onClick={() => setRefreshKey((value) => value + 1)}>
            Try again
          </Button>
        </Card>
      </main>
    );
  }

  const currentMember = members.find((member) => member.user_id === user.id);
  const isAdmin = currentMember?.role === "admin";
  const activeMembers = members.filter((member) => member.left_at === null);
  const leftMembers = members.filter((member) => member.left_at !== null);

  return (
    <main className="min-h-screen bg-bg pb-10 text-ink">
      <WaveHeader compact />
      <section className="mx-auto max-w-3xl px-6 pb-8">
        <button type="button" onClick={() => router.push("/")} className="-mt-3 mb-5 flex items-center gap-2 text-sm font-medium text-teal">
          <ArrowLeft size={18} /> My Trips
        </button>

        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-ink/60">{formatTripDates(trip.start_date, trip.end_date)}</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">{displayName(trip.name)}</h1>
          </div>
          {trip.status === "closed" ? <Chip className="bg-ink/10 text-ink/65">Closed</Chip> : null}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex -space-x-2">
            {activeMembers.slice(0, 5).map((member) => <Avatar key={member.id} name={displayName(member.name)} size="sm" />)}
          </div>
          <span className="text-sm text-ink/60">{members.length} members</span>
        </div>

        <Card className="mt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-ink/55">Join code</p>
              <p className="mt-1 text-2xl font-semibold tracking-[0.2em] text-teal">{trip.join_code}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void copyText(trip.join_code, "Join code copied.")} className="rounded-lg p-2 text-teal" aria-label="Copy join code"><Copy size={19} /></button>
              <button type="button" onClick={() => void handleShare()} className="rounded-lg p-2 text-teal" aria-label="Share link"><Share2 size={19} /></button>
            </div>
          </div>
          {notice ? <p className="mt-3 whitespace-pre-line break-words text-sm text-ink/65">{notice}</p> : null}
        </Card>

        {trip.status === "closed" ? (
          <Card className="mt-5 border border-teal/20 bg-cream/60">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal text-bg">
                <LockKeyhole size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">This trip has ended</h2>
                <p className="mt-1 text-sm text-ink/65">Expenses are locked. View the summary to settle up.</p>
                <Link
                  href={`/trips/${trip.id}/summary`}
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-tan px-4 text-sm font-semibold text-ink"
                >
                  View summary
                </Link>
              </div>
            </div>
          </Card>
        ) : null}

        <nav className="mt-7 grid grid-cols-4 border-b border-ink/15">
          {(["route", "expenses", "balances", "members"] as const).map((tab) => (
            <Link
              key={tab}
              href={`/trips/${trip.id}?tab=${tab}`}
              className={activeTab === tab ? "border-b-2 border-teal px-1 py-3 text-center text-xs font-semibold capitalize text-teal" : "px-1 py-3 text-center text-xs font-medium capitalize text-ink/50"}
            >
              {tab}
            </Link>
          ))}
        </nav>

        {activeTab === "route" ? (
          <RouteTab
            tripId={trip.id}
            origin={displayName(trip.origin)}
            destination={displayName(trip.destination)}
            startDate={trip.start_date}
            endDate={trip.end_date}
            tripStatus={trip.status}
          />
        ) : activeTab === "expenses" ? (
          <ExpensesTab
            tripId={trip.id}
            tripStartDate={trip.start_date}
            tripStatus={trip.status}
            members={members.map((member) => ({ id: member.id, name: displayName(member.name) }))}
          />
        ) : activeTab === "balances" ? (
          <BalancesTab
            tripId={trip.id}
            members={members.map((member) => ({ id: member.id, name: member.name }))}
          />
        ) : (
          <section className="mt-7">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-2xl font-semibold">Members</h2>
                <p className="mt-1 text-sm text-ink/60">{activeMembers.length} active · {leftMembers.length} left</p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {members.map((member) => (
                <Card key={member.id}>
                  <div className="flex items-start gap-3">
                    <Avatar name={member.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{member.name}</h3>
                        <Chip className={member.role === "admin" ? "bg-tan/25 text-ink" : "bg-cream text-ink/70"}>
                          {member.role === "admin" ? "Admin" : "Member"}
                        </Chip>
                      </div>
                      {member.left_at ? (
                        <p className="mt-2 flex items-center gap-1 text-sm text-ink/60">
                          <Clock3 size={14} /> Left on Day {dayNumber(trip.start_date, member.left_at)} · {dateLabel(member.left_at)}, {timeLabel(member.left_at)}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-ink/60">
                          Joined Day {dayNumber(trip.start_date, member.joined_at)} · {dateLabel(member.joined_at)}
                        </p>
                      )}
                      {isAdmin && trip.status === "active" && !member.left_at && member.user_id !== trip.created_by ? (
                        <button type="button" onClick={() => openMarkSheet(member)} className="mt-3 text-sm font-semibold text-brick">
                          Mark as left
                        </button>
                      ) : null}
                    </div>
                    <Chip className={member.left_at ? "bg-ink/10 text-ink/60" : "bg-sage/20 text-teal"}>
                      {member.left_at ? "Left" : "Active"}
                    </Chip>
                  </div>
                </Card>
              ))}
            </div>

            {isAdmin ? (
              <Card className="mt-6">
                <div className="flex items-center gap-3">
                  <LockKeyhole size={20} className="text-teal" />
                  <div>
                    <h3 className="font-semibold">Trip administration</h3>
                    <p className="mt-1 text-sm text-ink/60">Manage the trip after everyone has settled.</p>
                  </div>
                </div>
                {trip.status === "active" ? (
                  <Button variant="outline" className="mt-5 w-full" onClick={() => setCloseDialog(true)}>
                    Close trip
                  </Button>
                ) : (
                  <Chip className="mt-5 bg-ink/10 text-ink/60">Trip closed</Chip>
                )}
              </Card>
            ) : null}
          </section>
        )}
      </section>

      {selectedMember ? (
        <div className="fixed inset-0 z-30 flex items-end bg-ink/30">
          <div className="w-full rounded-t-3xl bg-bg px-6 pb-8 pt-5">
            <div className="mx-auto mb-5 h-1 w-12 rounded-full bg-ink/20" />
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Mark {displayName(selectedMember.name)} as left</h2>
              <button type="button" onClick={() => setSelectedMember(null)} aria-label="Close"><X size={21} /></button>
            </div>
            <form onSubmit={handleMarkLeft} className="mt-6 space-y-5">
              <Input label="Departure date" type="date" value={leftDate} onChange={(event) => setLeftDate(event.target.value)} />
              <Input label="Departure time" type="time" value={leftTime} onChange={(event) => setLeftTime(event.target.value)} />
              <div className="flex gap-3">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setSelectedMember(null)}>Cancel</Button>
                <Button type="submit" variant="danger" className="flex-1" loading={markingLeft}>Mark as left</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {closeDialog ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-ink/35 px-6">
          <Card className="w-full max-w-sm">
            <div className="flex items-start justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-cream text-teal">
                <LockKeyhole size={21} />
              </div>
              <button type="button" onClick={() => setCloseDialog(false)} aria-label="Close"><X size={21} /></button>
            </div>
            <Chip className="mt-5 bg-tan/25 text-ink">Admin only</Chip>
            <h2 className="mt-4 text-2xl font-semibold">Close this trip?</h2>
            <p className="mt-2 font-medium text-ink/80">{trip.name}</p>
            <p className="mt-3 text-sm leading-6 text-ink/65">Closing the trip stops new changes. You can still review the route, expenses, balances, and members.</p>
            <div className="mt-7 flex gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setCloseDialog(false)}>Cancel</Button>
              <Button type="button" variant="danger" className="flex-1" loading={closingTrip} onClick={() => void handleCloseTrip()}>Close trip</Button>
            </div>
          </Card>
        </div>
      ) : null}
    </main>
  );
}

export default function TripPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-bg p-6"><Skeleton className="mx-auto mt-10 h-48 max-w-3xl" /></main>}>
      <TripPageContent />
    </Suspense>
  );
}
