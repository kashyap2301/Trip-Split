"use client";

import type { User } from "@supabase/supabase-js";
import { Mail, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, BottomTabBar, Button, Card, Skeleton, WaveHeader } from "@/components";
import { getCurrentUser, signOut } from "@/lib/auth";
import { displayName } from "@/lib/display";

export default function ProfilePage() {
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
        <Skeleton className="mx-auto mt-10 h-24 max-w-3xl" />
      </main>
    );
  }

  const name = displayName((user.user_metadata?.name as string | undefined) || user.email?.split("@")[0]);

  return (
    <main className="min-h-screen bg-bg pb-24 text-ink">
      <WaveHeader compact />
      <section className="mx-auto max-w-3xl px-6 pb-8">
        <Card className="-mt-5">
          <div className="flex flex-col items-center text-center">
            <Avatar name={name} size="lg" />
            <h1 className="mt-4 text-2xl font-semibold">{name}</h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink/60">
              <Mail size={15} /> {user.email}
            </p>
          </div>
          <Button variant="outline" className="mt-8 w-full" loading={signingOut} onClick={() => void handleSignOut()}>
            <LogOut size={17} /> Sign out
          </Button>
        </Card>
      </section>
      <BottomTabBar active="profile" />
    </main>
  );
}
