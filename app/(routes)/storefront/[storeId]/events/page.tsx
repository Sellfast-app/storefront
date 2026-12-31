"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarDaysIcon, MapPinIcon } from "lucide-react";
import { format } from "date-fns";
import { DEMO_DATA_ENABLED } from "@/lib/demo-data";
import { isMockEventStorefront } from "@/lib/storefront-mock";
import { getPublishedEvents, type Event } from "@/lib/events-data";

type ApiPublicTicket = {
  id: string;
  name: string;
  type: string;
  price?: number | string | null;
  currentPrice?: number | string | null;
};

type ApiPublicTicketEvent = {
  id: string;
  name: string;
  description?: string | null;
  cover_image?: string | null;
  starts_at: string;
  ends_at: string;
  location?: string | null;
  tickets?: ApiPublicTicket[];
};

type StoreEvent = {
  id: string;
  name: string;
  description: string;
  coverImage: string;
  startDate: string;
  endDate: string;
  location: string;
  tickets: Array<{ name: string; price: number; type: string }>;
};

function fromApi(value: ApiPublicTicketEvent): StoreEvent {
  return {
    id: String(value.id),
    name: value.name || "Event",
    description: value.description || "",
    coverImage: value.cover_image || "",
    startDate: value.starts_at,
    endDate: value.ends_at,
    location: value.location || "Location to be announced",
    tickets: (value.tickets || []).map((ticket) => ({
      name: ticket.name,
      price: Number(ticket.currentPrice ?? ticket.price ?? 0),
      type: ticket.type,
    })),
  };
}

function fromMock(event: Event): StoreEvent {
  return {
    id: event.id,
    name: event.name,
    description: event.description || "",
    coverImage: event.coverImage || "",
    startDate: event.startDate,
    endDate: event.endDate,
    location: event.location || "Location to be announced",
    tickets: event.tickets.map((ticket) => ({
      name: ticket.name,
      price: Number(ticket.price || 0),
      type: ticket.type,
    })),
  };
}

function priceLabel(tickets: StoreEvent["tickets"]) {
  if (!tickets.length) return "Ticket";
  const first = tickets[0];
  if (first.price === 0) return "Free";
  return `From ₦${first.price.toLocaleString()}`;
}

export default function StoreEventsPage() {
  const params = useParams<{ storeId: string }>();
  const storeId = params?.storeId;
  const [events, setEvents] = useState<StoreEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!storeId) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        if (isMockEventStorefront(storeId) && DEMO_DATA_ENABLED) {
          setEvents(getPublishedEvents().map(fromMock));
          return;
        }

        const response = await fetch(`/api/tickets/stores/${encodeURIComponent(storeId)}/events`, {
          cache: "no-store",
        });
        const result = (await response.json()) as {
          status?: string;
          message?: string;
          data?: ApiPublicTicketEvent[];
        };
        if (!response.ok || result.status !== "success" || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unable to load events");
        }
        if (!cancelled) setEvents(result.data.map(fromApi));
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load events");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-[var(--store-primary)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-bold text-[#1A1A1A]">Unable to load events</h1>
          <p className="mt-2 text-sm text-[#6B7280]">{error}</p>
          <Link
            href={storeId ? `/storefront/${storeId}` : "/"}
            className="mt-5 inline-flex text-sm font-semibold text-[var(--store-primary)] hover:underline"
          >
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  if (!events.length) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-bold text-[#1A1A1A]">No events yet</h1>
          <p className="mt-2 text-sm text-[#6B7280]">This store has no published events right now.</p>
          <Link
            href={storeId ? `/storefront/${storeId}` : "/"}
            className="mt-5 inline-flex text-sm font-semibold text-[var(--store-primary)] hover:underline"
          >
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-[#F0F0F0] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <div>
            <Link
              href={storeId ? `/storefront/${storeId}` : "/"}
              className="text-sm font-medium text-[var(--store-primary)] hover:underline"
            >
              ← Back to store
            </Link>
            <h1 className="mt-2 text-2xl font-bold text-[#1A1A1A]">Events</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => {
            const start = new Date(event.startDate);
            const end = new Date(event.endDate);
            const multiDay = start.toDateString() !== end.toDateString();

            return (
              <Link
                key={event.id}
                href={storeId ? `/storefront/${storeId}` : "/"}
                className="group overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white transition-shadow hover:shadow-lg"
              >
                {event.coverImage ? (
                  <div className="relative h-48 w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={event.coverImage} alt={event.name} className="h-full w-full object-cover" />
                  </div>
                ) : (
                  <div className="flex h-48 w-full items-center justify-center bg-[var(--store-primary)]/10 text-sm font-medium text-[var(--store-primary)]">
                    No cover image
                  </div>
                )}

                <div className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold leading-snug text-[#1A1A1A]">{event.name}</h2>
                    <span className="shrink-0 rounded-full bg-[var(--store-primary)]/10 px-2.5 py-1 text-xs font-semibold text-[var(--store-primary)]">
                      {priceLabel(event.tickets)}
                    </span>
                  </div>

                  <div className="flex items-start gap-2 text-sm text-[#6B7280]">
                    <CalendarDaysIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {format(start, "dd MMM yyyy")}
                      {multiDay && ` - ${format(end, "dd MMM yyyy")}`}
                    </span>
                  </div>

                  <div className="flex items-start gap-2 text-sm text-[#6B7280]">
                    <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <span className="line-clamp-2">{event.location}</span>
                  </div>

                  {event.description && <p className="line-clamp-2 text-sm text-[#6B7280]">{event.description}</p>}
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}