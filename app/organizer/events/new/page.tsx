import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { getHeaderContext } from "@/lib/session";
import { EventForm } from "@/app/organizer/EventForm";

export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  const ctx = await getHeaderContext();
  if (!ctx.user || !ctx.isOrganizer) {
    redirect("/organizer");
  }

  return (
    <div className="min-h-screen bg-[#FAFBFD]">
      <AppHeader
        userEmail={ctx.user.email}
        regNo={ctx.profile?.reg_no}
        isOrganizer={true}
        isAdmin={ctx.isAdmin}
        unreadNotifications={ctx.unreadNotifications}
      />

      <main className="mx-auto max-w-2xl px-4 py-6">
        <Link href="/organizer" className="text-xs font-semibold text-[#2447D6] hover:underline">
          ← Organizer dashboard
        </Link>
        <h1 className="font-display mt-2 mb-4 text-2xl font-extrabold text-[#1B2340]">
          New Event Draft
        </h1>
        <EventForm chapters={ctx.chapters} />
      </main>
    </div>
  );
}
