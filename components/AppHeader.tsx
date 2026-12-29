"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Ticket } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AuthPanel } from "./AuthPanel";

interface AppHeaderProps {
  userEmail?: string | null;
  regNo?: string | null;
  isOrganizer?: boolean;
  isAdmin?: boolean;
  unreadNotifications?: number;
}

export function AppHeader({
  userEmail,
  regNo,
  isOrganizer,
  isAdmin,
  unreadNotifications = 0,
}: AppHeaderProps) {
  const router = useRouter();
  const [showAuth, setShowAuth] = useState(false);
  const [regInput, setRegInput] = useState("");
  const [regError, setRegError] = useState<string | null>(null);
  const [savingReg, setSavingReg] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);

  async function switchDemoRole() {
    setSwitchingRole(true);
    const supabase = createClient();
    const isCurrentlyStudent = userEmail === "demo.student@vitstudent.ac.in";
    const email = isCurrentlyStudent
      ? "demo.organizer@vitstudent.ac.in"
      : "demo.student@vitstudent.ac.in";
    const password = isCurrentlyStudent ? "DemoOrganizer@123" : "DemoStudent@123";
    await supabase.auth.signInWithPassword({ email, password });
    setSwitchingRole(false);
    router.refresh();
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
  }

  async function saveRegNo(e: React.FormEvent) {
    e.preventDefault();
    setSavingReg(true);
    setRegError(null);
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reg_no: regInput }),
    });
    const json = await res.json();
    setSavingReg(false);
    if (!res.ok) {
      setRegError(json.error?.message ?? "Could not save registration number");
      return;
    }
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#1B2340]/10 bg-[#FAFBFD]/95 backdrop-blur">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link href="/events" className="flex items-center gap-2 font-display text-lg font-extrabold text-[#1B2340]">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#FFD447] text-[#1B2340]">
            <Ticket className="h-4 w-4" />
          </span>
          CampusFlow
        </Link>

        <nav className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
          <Link href="/events" className="text-[#1B2340]/80 hover:text-[#2447D6]">
            Events
          </Link>
          {userEmail && (
            <Link href="/me" className="relative flex items-center gap-1 text-[#1B2340]/80 hover:text-[#2447D6]">
              <span>My Events</span>
              {unreadNotifications > 0 && (
                <span
                  aria-label={`${unreadNotifications} unread alerts`}
                  className="inline-flex items-center gap-0.5 rounded-full bg-[#B93A32] px-1.5 py-0.5 text-[10px] font-bold text-white"
                >
                  <Bell className="h-2.5 w-2.5" />
                  {unreadNotifications}
                </span>
              )}
            </Link>
          )}
          {isOrganizer && (
            <Link href="/organizer" className="text-[#2447D6] hover:underline">
              Organizer
            </Link>
          )}
          {isAdmin && (
            <Link href="/admin" className="text-[#17795A] hover:underline">
              Admin
            </Link>
          )}
          {(userEmail === "demo.student@vitstudent.ac.in" ||
            userEmail === "demo.organizer@vitstudent.ac.in") && (
            <button
              type="button"
              onClick={switchDemoRole}
              disabled={switchingRole}
              title="Quickly switch between Demo Student and Demo Organizer/Admin"
              className="rounded-md bg-[#FFD447]/60 px-2 py-1 text-[11px] font-bold text-[#1B2340] hover:bg-[#FFD447] disabled:opacity-50"
            >
              {switchingRole
                ? "Switching…"
                : userEmail === "demo.student@vitstudent.ac.in"
                  ? "→ Admin/Org"
                  : "→ Student"}
            </button>
          )}
          {userEmail ? (
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="inline-flex items-center gap-1 rounded-md border border-[#1B2340]/15 px-2 py-1 text-[#1B2340]/80 hover:border-[#B93A32] hover:text-[#B93A32]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAuth((s) => !s)}
              className="rounded-lg bg-[#2447D6] px-3 py-1.5 text-white hover:bg-[#1d3ab3]"
            >
              Sign in
            </button>
          )}
        </nav>
      </div>

      {showAuth && !userEmail && (
        <div className="mx-auto max-w-2xl px-4 pb-4">
          <AuthPanel onSuccess={() => setShowAuth(false)} />
        </div>
      )}

      {userEmail && !regNo && (
        <div className="border-t border-[#FFD447] bg-[#FFD447]/30 px-4 py-2.5">
          <form onSubmit={saveRegNo} className="mx-auto flex max-w-2xl flex-wrap items-center gap-2">
            <label htmlFor="reg-no-input" className="text-xs font-semibold text-[#1B2340]">
              Add your VIT Registration No. once:
            </label>
            <input
              id="reg-no-input"
              type="text"
              placeholder="24BCE1234"
              value={regInput}
              onChange={(e) => setRegInput(e.target.value)}
              required
              className="w-32 rounded-md border border-[#1B2340]/30 bg-white px-2.5 py-1 text-xs uppercase text-[#1B2340]"
            />
            <button
              type="submit"
              disabled={savingReg}
              className="rounded-md bg-[#1B2340] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
            >
              {savingReg ? "Saving…" : "Save"}
            </button>
            {regError && <span className="text-xs text-[#B93A32]">{regError}</span>}
          </form>
        </div>
      )}
    </header>
  );
}
