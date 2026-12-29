"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface AuthPanelProps {
  onSuccess?: () => void;
}

export function AuthPanel({ onSuccess }: AuthPanelProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signInWithGoogle() {
    setLoading("google");
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          window.location.pathname
        )}`,
        queryParams: { hd: "vitstudent.ac.in" },
      },
    });
    if (err) {
      setError(err.message);
      setLoading(null);
    }
  }

  async function signInDemo(role: "student" | "organizer") {
    setLoading(role);
    setError(null);
    const supabase = createClient();
    const email =
      role === "student"
        ? "demo.student@vitstudent.ac.in"
        : "demo.organizer@vitstudent.ac.in";
    const password =
      role === "student" ? "DemoStudent@123" : "DemoOrganizer@123";

    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(null);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
    onSuccess?.();
  }

  return (
    <div className="space-y-3 rounded-xl border border-[#1B2340]/15 bg-white p-4">
      <p className="text-sm font-semibold text-[#1B2340]">
        Sign in with your <span className="text-[#2447D6]">@vitstudent.ac.in</span> account
      </p>
      {error && (
        <p role="alert" className="rounded-lg bg-[#B93A32]/10 px-3 py-2 text-xs text-[#B93A32]">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={loading !== null}
        className="w-full rounded-lg bg-[#2447D6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1d3ab3] disabled:opacity-50"
      >
        {loading === "google" ? "Redirecting…" : "Continue with VIT Google"}
      </button>

      <div className="relative py-1 text-center text-xs text-[#1B2340]/50">
        <span>or use reviewer demo accounts</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => signInDemo("student")}
          disabled={loading !== null}
          className="rounded-lg border border-[#1B2340]/20 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#1B2340] hover:border-[#2447D6] disabled:opacity-50"
        >
          {loading === "student" ? "Signing in…" : "Demo Student"}
        </button>
        <button
          type="button"
          onClick={() => signInDemo("organizer")}
          disabled={loading !== null}
          className="rounded-lg border border-[#1B2340]/20 bg-[#FAFBFD] px-3 py-2 text-xs font-semibold text-[#1B2340] hover:border-[#2447D6] disabled:opacity-50"
        >
          {loading === "organizer" ? "Signing in…" : "Demo Organizer"}
        </button>
      </div>
    </div>
  );
}
