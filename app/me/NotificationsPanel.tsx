"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { NotificationRecord } from "@/lib/supabase/types";
import { formatIstDateTime } from "@/lib/time";

export function NotificationsPanel({
  initialNotifications,
}: {
  initialNotifications: NotificationRecord[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialNotifications);
  const [busy, setBusy] = useState(false);

  const unreadCount = items.filter((n) => !n.read_at).length;

  async function markAllRead() {
    setBusy(true);
    const res = await fetch("/api/me/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    setBusy(false);
    if (res.ok) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
      router.refresh();
    }
  }

  if (items.length === 0) return null;

  return (
    <section className="rounded-xl border border-[#1B2340]/15 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-base font-bold text-[#1B2340]">
          Alerts {unreadCount > 0 ? `(${unreadCount} unread)` : ""}
        </h2>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            disabled={busy}
            className="text-xs font-semibold text-[#2447D6] hover:underline disabled:opacity-50"
          >
            Mark all read
          </button>
        )}
      </div>

      <ul className="space-y-2">
        {items.map((n) => (
          <li
            key={n.id}
            className={`rounded-lg border px-3 py-2 text-xs ${
              n.read_at
                ? "border-[#1B2340]/10 bg-[#FAFBFD] text-[#1B2340]/70"
                : "border-[#FFD447] bg-[#FFD447]/20 text-[#1B2340] font-medium"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p>{n.message}</p>
              {n.event_id && (
                <Link
                  href={`/events/${n.event_id}`}
                  className="shrink-0 font-semibold text-[#2447D6] hover:underline"
                >
                  View
                </Link>
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#1B2340]/50">
              {formatIstDateTime(n.created_at)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
