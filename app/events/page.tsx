import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { TicketStubCard, type TicketStubEvent } from "@/components/TicketStubCard";
import { getHeaderContext } from "@/lib/session";
import { getIstDayGroup, type DayGroup } from "@/lib/time";

export const dynamic = "force-dynamic";

interface SearchParams {
  q?: string;
  chapter?: string;
  category?: string;
  page?: string;
}

const PAGE_SIZE = 20;
const GROUP_ORDER: DayGroup[] = ["Today", "Tomorrow", "This week", "Later"];

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const chapter = params.chapter?.trim() ?? "";
  const category = params.category?.trim() ?? "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const ctx = await getHeaderContext();

  const { data: chapters } = await ctx.supabase
    .from("chapters")
    .select("id, name, slug")
    .order("name");

  let query = ctx.supabase
    .from("events")
    .select("*, chapter:chapters!inner(id, name, slug), seats_taken", { count: "exact" })
    .eq("status", "published")
    .gte("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .range(from, to);

  if (q) query = query.ilike("title", `%${q}%`);
  if (category) query = query.eq("category", category);
  if (chapter) query = query.eq("chapter.slug", chapter);

  const { data: events, count } = await query;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const list = (events ?? []) as unknown as TicketStubEvent[];

  function pageHref(targetPage: number) {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (chapter) sp.set("chapter", chapter);
    if (category) sp.set("category", category);
    if (targetPage > 1) sp.set("page", String(targetPage));
    const qs = sp.toString();
    return qs ? `/events?${qs}` : "/events";
  }

  const grouped = new Map<DayGroup, TicketStubEvent[]>();
  for (const g of GROUP_ORDER) grouped.set(g, []);
  for (const ev of list) {
    if (!ev.starts_at) continue;
    const grp = getIstDayGroup(ev.starts_at);
    grouped.get(grp)?.push(ev);
  }

  return (
    <div className="min-h-screen bg-[#FAFBFD]">
      <AppHeader
        userEmail={ctx.user?.email}
        regNo={ctx.profile?.reg_no}
        isOrganizer={ctx.isOrganizer}
        isAdmin={ctx.isAdmin}
        unreadNotifications={ctx.unreadNotifications}
      />

      <main className="mx-auto max-w-2xl px-4 py-6">
        <div className="mb-5">
          <h1 className="font-display text-2xl font-extrabold text-[#1B2340]">
            Upcoming at VIT
          </h1>
          <p className="mt-1 text-sm text-[#1B2340]/70">
            Grab your seat in under a minute. Every event is a ticket.
          </p>
        </div>

        {/* Search and Filters */}
        <form method="GET" className="mb-6 grid grid-cols-1 gap-2 sm:grid-cols-4">
          <label className="sr-only" htmlFor="search-q">
            Search events by title
          </label>
          <input
            id="search-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search workshops, talks…"
            className="sm:col-span-2 rounded-lg border border-[#1B2340]/20 bg-white px-3 py-2 text-sm text-[#1B2340]"
          />
          <label className="sr-only" htmlFor="filter-chapter">
            Filter by chapter
          </label>
          <select
            id="filter-chapter"
            name="chapter"
            defaultValue={chapter}
            className="rounded-lg border border-[#1B2340]/20 bg-white px-2.5 py-2 text-sm text-[#1B2340]"
          >
            <option value="">All chapters</option>
            {(chapters ?? []).map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="filter-category">
              Filter by category
            </label>
            <select
              id="filter-category"
              name="category"
              defaultValue={category}
              className="flex-1 rounded-lg border border-[#1B2340]/20 bg-white px-2.5 py-2 text-sm text-[#1B2340]"
            >
              <option value="">All types</option>
              <option value="workshop">Workshop</option>
              <option value="talk">Talk</option>
              <option value="hackathon">Hackathon</option>
              <option value="competition">Competition</option>
              <option value="other">Other</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-[#2447D6] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1d3ab3]"
            >
              Go
            </button>
          </div>
        </form>

        {list.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#1B2340]/25 bg-white p-8 text-center">
            <p className="font-display text-base font-bold text-[#1B2340]">
              No matching events found
            </p>
            <p className="mt-1 text-sm text-[#1B2340]/65">
              Try clearing your filters or check back later.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {GROUP_ORDER.map((group) => {
              const items = grouped.get(group) ?? [];
              if (items.length === 0) return null;
              return (
                <section key={group}>
                  <h2 className="font-display mb-2.5 text-xs font-bold uppercase tracking-wider text-[#1B2340]/60">
                    {group}
                  </h2>
                  <div className="space-y-3">
                    {items.map((ev) => (
                      <TicketStubCard key={ev.id} event={ev} />
                    ))}
                  </div>
                </section>
              );
            })}

            {totalPages > 1 && (
              <nav
                aria-label="Events pagination"
                className="flex items-center justify-between border-t border-[#1B2340]/10 pt-4 text-xs font-semibold"
              >
                {page > 1 ? (
                  <Link
                    href={pageHref(page - 1)}
                    className="rounded-lg border border-[#1B2340]/20 bg-white px-3 py-1.5 text-[#1B2340] hover:border-[#2447D6]"
                  >
                    ← Previous
                  </Link>
                ) : (
                  <span className="text-[#1B2340]/35">← Previous</span>
                )}

                <span className="text-[#1B2340]/70">
                  Page {page} of {totalPages}
                </span>

                {page < totalPages ? (
                  <Link
                    href={pageHref(page + 1)}
                    className="rounded-lg border border-[#1B2340]/20 bg-white px-3 py-1.5 text-[#1B2340] hover:border-[#2447D6]"
                  >
                    Next →
                  </Link>
                ) : (
                  <span className="text-[#1B2340]/35">Next →</span>
                )}
              </nav>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
