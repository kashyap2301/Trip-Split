"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, Skeleton, WaveHeader } from "../../../components";
import { getCurrentUser } from "../../../lib/auth";
import { getSupabase } from "../../../lib/supabase";

type InvitePageProps = {
  params: { code: string };
};

export default function InvitePage({ params }: InvitePageProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [errorDetail, setErrorDetail] = useState("");

  useEffect(() => {
    let mounted = true;

    async function joinInvite() {
      const user = await getCurrentUser();
      if (!mounted) return;
      if (!user) {
        router.replace(`/login?next=/join/${encodeURIComponent(params.code)}`);
        return;
      }

      const supabase = getSupabase();
      const { data, error: rpcError } = await supabase.rpc("join_trip_by_code", { p_code: params.code });
      if (!mounted) return;

      if (rpcError) {
        setError(rpcError.message.toLowerCase().includes("closed") ? "That trip is closed." : "We couldn't find that trip.");
        setErrorDetail(rpcError.message);
        return;
      }
      if (data) router.replace(`/trips/${data}`);
      else setError("We couldn't find that trip.");
    }

    void joinInvite().catch(() => {
      if (mounted) setError("We couldn't join that trip. Please try again.");
    });

    return () => { mounted = false; };
  }, [params.code, router]);

  if (error) {
    return (
      <main className="min-h-screen bg-bg px-6 py-12 text-ink">
        <Card className="mx-auto max-w-md text-center">
          <h1 className="text-2xl font-semibold">Unable to join</h1>
          <p className="mt-2 text-sm text-ink/65">{error}</p>\n          {errorDetail ? <p className="mt-1 break-words text-xs text-ink/55">{errorDetail}</p> : null}
          <Button className="mt-6 w-full" onClick={() => router.push("/join")}>Try again</Button>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg text-ink">
      <WaveHeader />
      <section className="mx-auto max-w-md px-6 pt-8 text-center">
        <Skeleton className="mx-auto h-12 w-48" />
        <p className="mt-4 text-sm text-ink/65">Joining your trip…</p>
      </section>
    </main>
  );
}
