"use client";

import type { User } from "@supabase/supabase-js";
import { MapPinned, Plus, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, BottomTabBar, Button, Card, Chip, EmptyState, Skeleton, WaveHeader } from "../components";
import { getCurrentUser } from "../lib/auth";
import { getSupabase } from "../lib/supabase";
import { formatTripDates, type TripMemberProfile, type TripRecord } from "../lib/trips";
import { displayName } from "@/lib/display";

type TripRow = {
  trip_id: string;
  trips: TripRecord | null;
};

type TripCardData = TripRecord & {
  members: Array<{ id: string; name: string }>;
};

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "The trip list could not be loaded.";
}

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [trips, setTrips] = useState<TripCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadHome() {
      setLoading(true);
      setError("");

      try {
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          router.replace("/login");
          return;
        }

        if (mounted) setUser(currentUser);

        const supabase = getSupabase();
        const { data: tripRows, error: tripError } = await supabase
          .from("trip_members")
          .select("trip_id, trips(id, name, origin, destination, start_date, end_date, status, join_code)")
          .eq("user_id", currentUser.id)
          .is("left_at", null);

        if (tripError) throw tripError;

        const rows = (tripRows ?? []) as unknown as TripRow[];
        const records = rows.map((row) => row.trips).filter((trip): trip is TripRecord => Boolean(trip));
        const tripIds = records.map((trip) => trip.id);
        let memberRows: TripMemberProfile[] = [];

        if (tripIds.length > 0) {
          const { data: memberData, error: membersError } = await supabase
            .from("trip_members")
            .select("trip_id, user_id")
            .in("trip_id", tripIds)
            .is("left_at", null);

          if (membersError) throw membersError;

          const rawMembers = (memberData ?? []) as Array<{ trip_id: string; user_id: string }>;
          const userIds = [...new Set(rawMembers.map((member) => member.user_id))];
          const { data: profileData, error: profilesError } = userIds.length
            ? await supabase.from("profiles").select("id, name").in("id", userIds)
            : { data: [], error: null };

          if (profilesError) throw profilesError;
          const profileNames = new Map(
            ((profileData ?? []) as Array<{ id: string; name: string | null }>).map((profile) => [
              profile.id,
              profile.name || "Traveller"
            ])
          );
          memberRows = rawMembers.map((member) => ({
            ...member,
            name: displayName(profileNames.get(member.user_id))
          }));
        }

        if (!mounted) return;
        setTrips(records.map((trip) => ({
          ...trip,
          members: memberRows
            .filter((member) => member.trip_id === trip.id)
            .map((member) => ({ id: member.user_id, name: displayName(member.name) }))
        })));
        setLoading(false);
      } catch (loadError) {
        if (!mounted) return;
        setError(errorMessage(loadError));
        setTrips([]);
        setLoading(false);
      }
    }

    void loadHome();

    return () => {
      mounted = false;
    };
  }, [router]);

  if (loading) {
    return (
      <main className="min-h-screen bg-bg p-6">
        <div className="mx-auto max-w-3xl space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-bg pb-24 text-ink">
        <WaveHeader compact />
        <section className="mx-auto max-w-3xl px-6 pb-8">
          <Card className="-mt-5 text-center">
            <h1 className="text-xl font-semibold">Couldn&apos;t load your trips</h1>
            <p className="mt-2 break-words text-sm text-ink/65">{error}</p>
            <Button className="mt-6 w-full" onClick={() => window.location.reload()}>
              Try again
            </Button>
          </Card>
        </section>
        <BottomTabBar active="trips" />
      </main>
    );
  }

  if (!user) return null;

  const name = displayName((user.user_metadata?.name as string | undefined) || user.email?.split("@")[0]);

  return (
    <main className="min-h-screen bg-bg pb-24 text-ink">
      <WaveHeader compact />
      <section className="mx-auto max-w-3xl px-6 pb-8">
        <div className="-mt-5">
          <p className="text-sm text-ink/60">Good to see you</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Hi, {name}</h1>
        </div>

        <div className="mt-7 flex gap-3">
          <Button className="flex-1" onClick={() => router.push("/trips/new")}>
            <Plus size={17} /> Create trip
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => router.push("/join")}>
            <UserPlus size={17} /> Join trip
          </Button>
        </div>

        <div className="mt-9 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Your trips</h2>
          <Chip>{trips.length}</Chip>
        </div>

        {trips.length === 0 ? (
          <Card className="mt-4">
            <EmptyState
              title="No trips yet"
              description="Create a trip or join one with a code to start splitting."
              action={<MapPinned size={52} className="text-sage" />}
            />
          </Card>
        ) : (
          <div className="mt-4 space-y-4">
            {trips.map((trip) => (
              <Link key={trip.id} href={`/trips/${trip.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-semibold">{displayName(trip.name)}</h3>
                    <Chip className={trip.status === "active" ? "bg-sage/20 text-teal" : "bg-ink/10 text-ink/60"}>
                      {trip.status === "active" ? "Active" : "Closed"}
                    </Chip>
                  </div>
                  <p className="mt-2 text-sm text-ink/65">{displayName(trip.origin)} → {displayName(trip.destination)}</p>
                  <p className="mt-1 text-sm text-ink/55">{formatTripDates(trip.start_date, trip.end_date)}</p>
                  <div className="mt-5 flex items-end justify-between gap-3">
                    <div className="flex -space-x-2">
                      {trip.members.slice(0, 4).map((member) => (
                        <Avatar key={member.id} name={member.name} size="sm" />
                      ))}
                      {trip.members.length > 4 ? <Chip className="ml-3">+{trip.members.length - 4}</Chip> : null}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-ink/55">Your balance</p>
                      <p className="font-semibold text-teal">₹0</p>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
      <BottomTabBar active="trips" />
    </main>
  );
}
