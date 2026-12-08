"use client";

import { LockKeyhole, Mail, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { Button, Input, Skeleton, WaveHeader } from "@/components";
import { getSupabase } from "@/lib/supabase";

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next")?.startsWith("/") ? searchParams.get("next") ?? "/" : "/";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace(nextPath);
    });
  }, [nextPath, router]);

  function validate() {
    if (!name.trim()) return "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email.";
    if (password.length < 6) return "Password must be at least 6 characters.";
    if (password !== confirmPassword) return "Passwords do not match.";
    return "";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setLoading(true);
    const supabase = getSupabase();
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: name.trim() } }
    });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message.toLowerCase().includes("already registered") ? "That email is already registered." : signUpError.message);
      return;
    }

    router.replace(nextPath);
  }

  return (
    <main className="min-h-screen bg-bg text-ink">
      <WaveHeader />
      <section className="mx-auto w-full max-w-md px-6 pb-12">
        <div className="-mt-5 rounded-2xl bg-bg px-1 pt-2">
          <div className="mb-6 flex justify-center">
            <img src="/logo.png" alt="Trip split" className="h-[72px] w-auto object-contain" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Create your account</h1>
          <p className="mt-2 text-sm text-ink/65">Start splitting without the spreadsheet.</p>
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <Input label="Name" placeholder="Your name" icon={UserRound} value={name} onChange={(event) => setName(event.target.value)} />
            <Input label="Email" type="email" placeholder="you@example.com" icon={Mail} value={email} onChange={(event) => setEmail(event.target.value)} />
            <Input label="Password" type="password" placeholder="At least 6 characters" icon={LockKeyhole} value={password} onChange={(event) => setPassword(event.target.value)} />
            <Input label="Confirm Password" type="password" placeholder="Repeat your password" icon={LockKeyhole} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            {error ? <p role="alert" className="text-sm text-brick">{error}</p> : null}
            <Button type="submit" className="w-full" loading={loading}>Sign up</Button>
          </form>
          <p className="mt-8 text-center text-sm text-ink/65">
            Already have an account? <Link href="/login" className="font-semibold text-teal">Login</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-bg p-6"><Skeleton className="mx-auto mt-10 h-12 max-w-md" /></main>}>
      <SignupForm />
    </Suspense>
  );
}
