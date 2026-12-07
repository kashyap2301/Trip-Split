import type { User } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";

export async function getCurrentUser(): Promise<User | null> {
  const supabase = getSupabase();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  return user;
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
