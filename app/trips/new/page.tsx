"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button, Card, Input, WaveHeader } from "../../../components";
import { getSupabase } from "../../../lib/supabase";

export default function NewTripPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [error, setError] = useState("");
  const [errorDetail, setErrorDetail] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !origin.trim() || !destination.trim() || !startDate || !endDate) {
      setError("Fill in every field to create your trip.");
      return;
    }
    if (endDate < startDate) {
      setError("End date cannot be before the start date.");
      return;
    }

    setError("");
    setErrorDetail("");
    setLoading(true);
    const supabase = getSupabase();
    const { data, error: rpcError } = await supabase.rpc("create_trip", {
      p_name: name.trim(),
      p_origin: origin.trim(),
      p_destination: destination.trim(),
      p_start: startDate,
      p_end: endDate,
      p_currency: currency.trim() || "INR"
    });
    setLoading(false);

    if (rpcError) {
      setError("We couldn't create that trip. Please try again.");
      setErrorDetail(rpcError.message);
      return;
    }

    const trip = Array.isArray(data) ? data[0] : data;
    if (!trip?.id) {
      setError("Trip created, but its page could not be opened.");
      setErrorDetail("The RPC returned no trip id.");
      return;
    }
    router.replace(`/trips/${trip.id}`);
  }

  return (
    <main className="min-h-screen bg-bg pb-10 text-ink">
      <WaveHeader />
      <section className="mx-auto max-w-md px-6 pb-8">
        <button type="button" onClick={() => router.back()} className="-mt-3 mb-6 flex items-center gap-2 text-sm font-medium text-teal">
          <ArrowLeft size={18} /> Back
        </button>
        <Card>
          <h1 className="text-3xl font-semibold tracking-tight">Create a trip</h1>
          <p className="mt-2 text-sm text-ink/65">Where are you headed?</p>
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <Input label="Trip name" placeholder="Udaipur weekend" value={name} onChange={(event) => setName(event.target.value)} />
            <Input label="Origin" placeholder="Delhi" value={origin} onChange={(event) => setOrigin(event.target.value)} />
            <Input label="Destination" placeholder="Udaipur" value={destination} onChange={(event) => setDestination(event.target.value)} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
              <Input label="End date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </div>
            <Input label="Currency" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} />
            {error ? (\n              <div role="alert" className="text-sm text-brick">\n                <p>{error}</p>\n                {errorDetail ? <p className="mt-1 break-words text-xs text-ink/60">{errorDetail}</p> : null}\n              </div>\n            ) : null}
            <Button type="submit" className="w-full" loading={loading}>Create trip</Button>
          </form>
        </Card>
      </section>
    </main>
  );
}
