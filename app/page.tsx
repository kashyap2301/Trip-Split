"use client";

import type { User } from "@supabase/supabase-js";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, Button, Card, Skeleton, WaveHeader } from "../components";
import { getCurrentUser, signOut } from "../lib/auth";

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let mounted = true;

    getCurrentUser()
      .then((currentUser) => {
        if (!mounted) return;
        if (!currentUser) {
          router.replace("/login");
          return;
        }
        setUser(currentUser);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) router.replace("/login");
      });

    return () => {
      mounted = false;
    };
  }, [router]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
    } finally {
      setSigningOut(false);
    }
  }

  if (loading || !user) {
    return (
      <main className="min-h-screen bg-bg p-6">
        <Skeleton className="mx-auto mt-10 h-12 max-w-md" />
      </main>
    );
  }

  const name =
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "traveller";

  return (
    <main className="min-h-screen bg-bg text-ink">
      <WaveHeader />
      <section className="mx-auto max-w-md px-6 pb-12">
        <Card className="-mt-5">
          <div className="flex items-center gap-4">
            <Avatar name={name} size="lg" />
            <div>
              <p className="text-sm text-ink/60">Welcome back</p>
              <h1 className="text-2xl font-semibold">Hi, {name}</h1>
            </div>
          </div>
          <Button
            variant="outline"
            className="mt-8 w-full"
            loading={signingOut}
            onClick={() => void handleSignOut()}
          >
            <LogOut size={17} /> Sign out
          </Button>
        </Card>
      </section>
    </main>
  );
}
