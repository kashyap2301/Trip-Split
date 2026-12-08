"use client";

import { Mail, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { Button, Input, Skeleton, WaveHeader } from "@/components";
import { getSupabase } from "@/lib/supabase";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next")?.startsWith("/") ? searchParams.get("next") ?? "/" : "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace(nextPath);
    });
  }, [nextPath, router]);

  async function submit(emailValue: string, passwordValue: string, isDemo = false) {
    setError("");
    if (!emailValue || !passwordValue) {
      setError("Enter your email and password.");
      return;
    }

    setLoading(!isDemo);
    setDemoLoading(isDemo);
    const supabase = getSupabase();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: emailValue, password: passwordValue });
    setLoading(false);
    setDemoLoading(false);

    if (signInError) {
      setError("That email or password is incorrect.");
      return;
    }

    router.replace(nextPath);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(email, password);
  }

  function tryDemo() {
    const demoEmail = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "";
    const demoPassword = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";
    if (!demoEmail || !demoPassword) {
      setError("Demo access is not configured yet.");
      return;
    }
    void submit(demoEmail, demoPassword, true);
  }

  return (
    <main className="min-h-screen bg-bg text-ink">
      <WaveHeader />
      <section className="mx-auto w-full max-w-md px-6 pb-12">
        <div className="-mt-5 rounded-2xl bg-bg px-1 pt-2">
          <div className="mb-6 flex justify-center">
            <img src="/logo.png" alt="Trip split" className="h-[72px] w-auto object-contain" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mt-2 text-sm text-ink/65">Split the trip, keep the memories.</p>
          <form onSubmit={handleSubmit} className="mt-8 space-y-6">
            <Input label="Email" type="email" placeholder="you@example.com" icon={Mail} value={email} onChange={(event) => setEmail(event.target.value)} />
            <Input label="Password" type="password" placeholder="Your password" icon={LockKeyhole} value={password} onChange={(event) => setPassword(event.target.value)} />
            <div className="flex items-center justify-between gap-4 text-sm">
              <label className="flex items-center gap-2 text-ink/70">
                <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="h-4 w-4 accent-teal" />
                Remember me
              </label>
              <a href="#" onClick={(event) => event.preventDefault()} className="font-medium text-teal">Forgot password?</a>
            </div>
            {error ? <p role="alert" className="text-sm text-brick">{error}</p> : null}
            <Button type="submit" className="w-full" loading={loading}>Login</Button>
          </form>
          <Button type="button" variant="outline" className="mt-3 w-full" loading={demoLoading} onClick={tryDemo}>Try demo</Button>
          <p className="mt-8 text-center text-sm text-ink/65">
            Don&apos;t have an account? <Link href="/signup" className="font-semibold text-teal">Sign Up</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-bg p-6"><Skeleton className="mx-auto mt-10 h-12 max-w-md" /></main>}>
      <LoginForm />
    </Suspense>
  );
}
