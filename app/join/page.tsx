"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { ClipboardEvent, FormEvent, useRef, useState } from "react";
import { Button, Card, WaveHeader } from "@/components";
import { getSupabase } from "@/lib/supabase";

const CODE_LENGTH = 6;

export default function JoinPage() {
  const router = useRouter();
  const [code, setCode] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [error, setError] = useState("");
  const [errorDetail, setErrorDetail] = useState("");
  const [loading, setLoading] = useState(false);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  function updateCode(index: number, value: string) {
    const nextValue = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-1);
    const nextCode = [...code];
    nextCode[index] = nextValue;
    setCode(nextCode);
    if (nextValue && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LENGTH);
    const nextCode = Array(CODE_LENGTH).fill("");
    pasted.split("").forEach((character, index) => {
      nextCode[index] = character;
    });
    setCode(nextCode);
    if (pasted.length > 0) inputs.current[Math.min(pasted.length, CODE_LENGTH) - 1]?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const joinedCode = code.join("");
    if (joinedCode.length !== CODE_LENGTH) {
      setError("Enter all 6 characters of the join code.");
      return;
    }

    setError("");
    setErrorDetail("");
    setLoading(true);
    const supabase = getSupabase();
    const { data, error: rpcError } = await supabase.rpc("join_trip_by_code", { p_code: joinedCode });
    setLoading(false);

    if (rpcError) {
      const message = rpcError.message.toLowerCase();
      setError(message.includes("closed") ? "That trip is closed." : "We couldn't find that trip.");
      setErrorDetail(rpcError.message);
      return;
    }
    if (!data) {
      setError("We couldn't find that trip.");
      setErrorDetail("The RPC returned no trip id.");
      return;
    }
    router.replace(`/trips/${data}`);
  }

  return (
    <main className="min-h-screen bg-bg pb-10 text-ink">
      <WaveHeader compact />
      <section className="mx-auto max-w-3xl px-6 pb-8">
        <button type="button" onClick={() => router.back()} className="-mt-3 mb-6 flex items-center gap-2 text-sm font-medium text-teal">
          <ArrowLeft size={18} /> Back
        </button>
        <Card>
          <div className="mb-6 flex justify-center">
            <img src="/logo.png" alt="Trip split" className="h-[72px] w-auto object-contain" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Join a trip</h1>
          <p className="mt-2 text-sm text-ink/65">Enter the 6-character code shared by your trip admin.</p>
          <form onSubmit={handleSubmit} className="mt-8">
            <div className="flex justify-between gap-2">
              {code.map((character, index) => (
                <input
                  key={index}
                  ref={(element) => { inputs.current[index] = element; }}
                  value={character}
                  maxLength={1}
                  inputMode="text"
                  autoCapitalize="characters"
                  aria-label={`Join code character ${index + 1}`}
                  onChange={(event) => updateCode(index, event.target.value)}
                  onPaste={handlePaste}
                  onKeyDown={(event) => {
                    if (event.key === "Backspace" && !code[index] && index > 0) inputs.current[index - 1]?.focus();
                  }}
                  className="h-14 w-10 rounded-xl border border-ink/20 bg-white text-center text-xl font-semibold uppercase text-ink outline-none focus:border-teal focus:ring-2 focus:ring-teal/20"
                />
              ))}
            </div>
            {error ? (
              <div role="alert" className="mt-5 text-sm text-brick">
                <p>{error}</p>
                {errorDetail ? <p className="mt-1 break-words text-xs text-ink/60">{errorDetail}</p> : null}
              </div>
            ) : null}
            <Button type="submit" className="mt-7 w-full" loading={loading}>Join with code</Button>
          </form>
        </Card>
      </section>
    </main>
  );
}
