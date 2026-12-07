"use client";

import { ArrowLeft } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, Skeleton, WaveHeader } from "../../../components";
import { getCurrentUser } from "../../../lib/auth";
import { getSupabase } from "../../../lib/supabase";
import type { TripRecord } from "../../../lib/trips";

export default function TripPlaceholderPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [trip, setTrip] = useState<TripRecord | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadTrip() {
      const user = await getCurrentUser();
      if (!user) {
        router.replace("/login");
        return;
      }

      const supabase = getSupabase();
      const { data, error: tripError } = await supabase
        .from("trips")
        .select("id, name, origin, destination, start_date, end_date, status, join_code")
        .eq("id", params.id)
        .single();

      if (!mounted) return;
      if (tripError || !data) {
        setError("We couldn't load that trip.");
        return;
      }
      setTrip(data as TripRecord);
    }

    void loadTrip().catch(() => {
      if (mounted) setError("We couldn't load that trip.");
    });

    return () => { mounted = false; };
  }, [params.id, router]);

  if (error) {
    return <main className="min-h-screen bg-bg px-6 py-12 text-ink"><Card className="mx-auto max-w-md text-center"><h1 className="text-2xl font-semibold">Trip unavailable</h1><p className="mt-2 text-sm text-ink/65">{error}</p></Card></main>;
  }

  if (!trip) {
    return <main className="min-h-screen bg-bg p-6"><Skeleton className="mx-auto mt-10 h-48 max-w-md" /></main>;
  }

  return (
    <main className="min-h-screen bg-bg pb-10 text-ink">
      <WaveHeader />
      <section className="mx-auto max-w-md px-6 pb-8">
        <button type="button" onClick={() => router.push("/")} className="-mt-3 mb-6 flex items-center gap-2 text-sm font-medium text-teal">
          <ArrowLeft size={18} /> My trips
        </button>
        <Card>
          <p className="text-sm text-ink/60">Trip</p>
          <h1 className="mt-1 text-3xl font-semibold">{trip.name}</h1>
          <p className="mt-3 text-sm text-ink/65">{trip.origin} → {trip.destination}</p>
          <div className="mt-6 rounded-xl bg-cream p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-ink/60">Join code</p>
          <p className="mt-1 text-2xl font-semibold tracking-[0.2em] text-teal">{trip.join_code}</p>
          </div>
        </Card>
      </section>
    </main>
  );
}
