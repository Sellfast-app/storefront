// app/storefront/[storeId]/page.tsx
"use client";

import Image from "next/image";
import { currentBranchSelection, foodBranchProducts, retailBranchProducts, selectedBranch, previewBranches } from "@/lib/branch-preview";
import { DEMO_DATA_ENABLED } from "@/lib/demo-data";
import Link from "next/link";
import React, { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import Banner from "@/public/Banner.png";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogOverlay } from "@/components/ui/dialog";
import { useCart } from "@/context/CartContext";
import CartButton from "@/components/CartButton";
import CartView from "@/components/CartView";
import FoodProductGrid from "@/components/FoodproductGrid";
import FoodItemModal from "@/components/FoodItemModal";
import ProductSearch, { ProductSearchItem } from "@/components/ProductSearch";
import BannerCarousel from "@/components/BannerCarousel";
import { useSubscriptionCheck } from "@/hooks/useSubscriptionCheck";
import { AvailabilityModal } from "@/components/AvailabilityModal";
import type { StoreAvailabilityEntry } from "@/hooks/useStoreAvailability";
import { useStoreAvailability } from "@/hooks/useStoreAvailability";
import { FoodItem } from "@/lib/mockdata";
import {
  isMockEventStorefront,
  isMockFoodStorefront,
  isMockRetailStorefront,
  mockEventStoreDetails,
  mockFoodStoreDetails,
  mockRetailProducts,
  mockRetailStoreDetails,
  mockStorefrontFoodItems,
  mockStoreReviews,
} from "@/lib/storefront-mock";
import { Event, getPublishedEvents } from "@/lib/events-data";
import PaystackLogo from "@/components/svgIcons/PaystackLogo";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Search,
  SlidersHorizontal,
  Store,
  Ticket,
  Truck,
  Twitter,
  X,
  Users,
  ArrowRight,
} from "lucide-react";
import { format } from "date-fns";
import { formatStoreCurrency, setStoreCurrency } from "@/lib/currency";
import { getContrastingTextColor } from "@/lib/storefront-theme";

interface StoreDetails {
  id: string;
  vendor_id: string;
  store_name: string;
  business_type: string;
  store_description: string;
  store_url: string;
  qr_url: string | null;
  bot_url: string | null;
  logo: string | null;
  banner: string | null;
  banner_style?: "portrait" | "carousel";
  banner_images?: string[];
  metadata: {
    v2?: { business_type?: string; country?: string; currency?: string };
    city: string;
    phone: string;
    state: string;
    bot_qr: string;
    address: string;
    country: string;
    latitude: number;
    longitude: number;
    post_code: string;
    owner_name: string;
    brand_color: {
      accent: string;
      primary: string;
      secondary: string;
      text?: string;
    };
    storefront_announcement?: {
      enabled: boolean;
      message: string;
      background_color: string;
      text_color: string;
    };
    storefront_footer_image?: string;
    storefront_about_us?: string;
    storefront_banner_style?: "portrait" | "carousel";
    storefront_banner_images?: string[];
    storefront_carousel_slides?: Array<{ image: string; title?: string; description?: string }>;
    address_line_2: string;
    instagram?: string;
    facebook?: string;
    twitter?: string;
    x?: string;
    email?: string;
  };
  cac: string | null;
  tin: string | null;
  doctype: string | null;
  cert_media: string | null;
  updated_at: string;
  subaccount_code: string | null;
  availability?: StoreAvailabilityEntry[];
  is_manually_closed?: boolean;
}

interface StoreReview {
  id: string;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

interface Product {
  id: string;
  store_id: string;
  variants: string;
  created_at: string;
  updated_at: string;
  product_sku: string;
  product_name: string;
  product_type: string;
  collection_name?: string | null;
  product_price: number;
  original_product_price?: number;
  discount_amount?: number;
  product_images: string[];
  product_status: string;
  est_prod_days_to: number;
  product_quantity: number;
  est_prod_days_from: number;
  product_description: string;
  branch_price_min?: number;
  branch_price_max?: number;
  branch_price_varies?: boolean;
}

type ratings = string | number;
type totalListings = number;

const getImageUrl = (imagePath: string | null): string | null => {
  if (!imagePath) return null;
  if (imagePath.startsWith("/")) return imagePath;
  if (imagePath.startsWith("http")) return imagePath;
  const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
  return `${API_BASE_URL}${imagePath}`;
};

const isFoodBusinessType = (businessType?: string) => {
  const normalized = businessType?.toLowerCase() || "";
  return normalized.includes("restaurant") || normalized.includes("food");
};

const isTicketBusinessType = (businessType?: string) => {
  const normalized = businessType?.toLowerCase() || "";
  return normalized.includes("ticket") || normalized.includes("event");
};

interface ApiPublicTicket {
  id: string;
  name: string;
  type: string;
  price?: number | string | null;
  currentPrice?: number | string | null;
  imageUrl?: string | null;
  quantity?: number | string | null;
  sold?: number | string | null;
  orderLimitPerPerson?: number | string | null;
  tag?: string | null;
  discount?: { type: "fixed" | "percentage"; value: number; startsAt?: string | null; endsAt?: string | null } | null;
}

interface ApiPublicTicketEvent {
  id: string;
  name: string;
  description?: string | null;
  cover_image?: string | null;
  starts_at: string;
  ends_at: string;
  location?: string | null;
  organizer_name?: string | null;
  tickets?: ApiPublicTicket[];
}

function mapPublicTicketEvent(value: ApiPublicTicketEvent): Event {
  const startsAt = new Date(value.starts_at);
  const endsAt = new Date(value.ends_at);
  const tickets = value.tickets || [];
  return {
    id: String(value.id),
    name: String(value.name || "Event"),
    description: String(value.description || ""),
    coverImage: getImageUrl(value.cover_image || null) || "",
    startDate: startsAt.toISOString(),
    endDate: endsAt.toISOString(),
    startTime: startsAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    endTime: endsAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    location: String(value.location || "Location to be announced"),
    organizerName: String(value.organizer_name || ""),
    organizerEmail: "",
    organizerPhone: "",
    status: "published",
    tickets: tickets.map((ticket) => ({
      id: String(ticket.id),
      name: String(ticket.name || "Ticket"),
      type: ticket.type === "invite" ? "invite" : ticket.type === "free" ? "free" : "paid",
      price: Number(ticket.currentPrice ?? ticket.price ?? 0),
      originalPrice: Number(ticket.price || 0) > Number(ticket.currentPrice ?? ticket.price ?? 0) ? Number(ticket.price) : undefined,
      imageUrl: getImageUrl(ticket.imageUrl || null),
      quantity: Number(ticket.quantity || 0),
      sold: Number(ticket.sold || 0),
      orderLimitPerPerson: Number(ticket.orderLimitPerPerson || 1),
      tag: String(ticket.tag || ""),
      discount: ticket.discount || null,
    })),
    totalCapacity: tickets.reduce((total, ticket) => total + Number(ticket.quantity || 0), 0),
    createdAt: "",
    updatedAt: "",
  };
}

// ─── Shared Header ────────────────────────────────────────────────────────────

interface V2TemplateProps {
  storeId: string;
  storeDetails: StoreDetails;
  storeReviews: StoreReview[];
  listings: number;
  ratings: ratings;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  toggleCart: () => void;
  showCart: boolean;
  logoUrl: string | null;
  bannerUrl: string | null;
  getWhatsAppUrl: (phoneNumber: string) => string;
}

interface V2RetailTemplateProps extends V2TemplateProps {
  filteredProducts: Product[];
  allProducts: Product[];
  isLoadingProducts: boolean;
  handleAddToCart: (event: React.MouseEvent, product: Product) => void;
}

interface V2FoodTemplateProps extends V2TemplateProps {
  foodItems: FoodItem[];
  isLoadingProducts: boolean;
}

interface V2EventTemplateProps extends V2TemplateProps {
  events: Event[];
  isLoadingEvents: boolean;
  eventsError: string | null;
}

function V2StoreHeader({
  storeDetails,
  logoUrl,
  searchQuery,
  setSearchQuery,
  toggleCart,
  showMobileSearch,
  setShowMobileSearch,
  searchItems,
}: Pick<
  V2TemplateProps,
  "storeDetails" | "logoUrl" | "searchQuery" | "setSearchQuery" | "toggleCart"
> & {
  showMobileSearch: boolean;
  setShowMobileSearch: (v: boolean) => void;
  searchItems: ProductSearchItem[];
}) {
  return (
    <header className="sticky top-0 z-20 w-full border-b border-[#F1F1F1] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <Link href="#" className="flex items-center gap-3 shrink-0">
          {logoUrl ? (
            <Image
              src={logoUrl}
              alt={`${storeDetails.store_name} logo`}
              width={40}
              height={40}
              className="h-10 w-10 rounded-full object-cover ring-2 ring-[#E8F5E9]"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--store-primary)] text-white">
              <Store className="h-4 w-4" />
            </div>
          )}
          <div className="hidden sm:block">
            <p className="text-sm font-bold tracking-tight">{storeDetails.store_name}</p>
            <p className="text-[11px] text-[#71717A] uppercase tracking-wide">{storeDetails.business_type}</p>
          </div>
        </Link>

        <div className="hidden flex-1 justify-center px-6 md:flex">
          <div className="relative w-full max-w-lg">
            <ProductSearch value={searchQuery} onChange={setSearchQuery} items={searchItems} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white md:hidden"
            onClick={() => setShowMobileSearch(!showMobileSearch)}
          >
            {showMobileSearch ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
          <CartButton onClick={toggleCart} />
        </div>
      </div>

      {showMobileSearch && (
        <div className="border-t border-[#F1F1F1] px-4 py-3 md:hidden">
          <div className="relative">
            <ProductSearch value={searchQuery} onChange={setSearchQuery} items={searchItems} />
          </div>
        </div>
      )}
    </header>
  );
}

function StoreAnnouncement({ storeDetails }: { storeDetails: StoreDetails }) {
  const announcement = storeDetails.metadata?.storefront_announcement;
  if (!announcement?.enabled || !announcement.message.trim()) return null;

  return (
    <div
      className="overflow-hidden py-2 text-xs font-semibold"
      role="status"
      aria-label="Store announcement"
      style={{ backgroundColor: announcement.background_color, color: announcement.text_color }}
    >
      <div className="storefront-announcement-track" aria-hidden="true">
        <span>{announcement.message}</span>
        <span>{announcement.message}</span>
      </div>
      <span className="sr-only">{announcement.message}</span>
    </div>
  );
}

function storefrontThemeStyle(storeDetails: StoreDetails): React.CSSProperties {
  const colors = storeDetails.metadata?.brand_color;
  return {
    "--store-primary": colors?.primary || "#005B14",
    "--store-secondary": colors?.secondary || "#4FCA6A",
    "--store-accent": colors?.accent || "#E8F5E9",
    "--store-text": colors?.text || "#111827",
    "--store-button-text": getContrastingTextColor(colors?.primary || "#005B14"),
  } as React.CSSProperties;
}

function StorefrontFooter({
  storeDetails,
  logoUrl,
}: Pick<V2TemplateProps, "storeDetails" | "logoUrl">) {
  return (
    <footer
      className="mt-16 bg-cover bg-center text-white"
      style={{ backgroundImage: `url("${storeDetails.metadata?.storefront_footer_image || '/Banner.png'}")` }}
    >
      <div className="bg-[#061400]/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 md:flex-row lg:px-8">
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <Image
                src={logoUrl}
                alt={storeDetails.store_name}
                width={38}
                height={38}
                className="h-9 w-9 rounded-full object-cover ring-2 ring-white/20"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/20">
                <Store className="h-4 w-4" />
              </div>
            )}
            <div>
              <p className="text-sm font-semibold">{storeDetails.store_name}</p>
              <p className="text-xs text-white/60">{storeDetails.business_type}</p>
            </div>
          </div>
          <p className="text-xs text-white/70 md:text-right">
            Powered by{" "}
            <a href="https://swiftree.app" className="font-semibold text-white hover:underline">
              Swiftree
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

function RetailStorefrontFooter({
  storeId,
  storeDetails,
  logoUrl,
}: Pick<V2TemplateProps, "storeId" | "storeDetails" | "logoUrl">) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const normalizeExternalUrl = (value?: string | null) => {
    if (!value) return null;
    if (value.startsWith("http://") || value.startsWith("https://")) return value;
    return `https://${value}`;
  };

  const socialLinks = [
    {
      label: "Instagram",
      href: normalizeExternalUrl(storeDetails.metadata?.instagram),
      icon: Instagram,
    },
    {
      label: "Facebook",
      href: normalizeExternalUrl(storeDetails.metadata?.facebook),
      icon: Facebook,
    },
    {
      label: "X",
      href: normalizeExternalUrl(storeDetails.metadata?.x || storeDetails.metadata?.twitter),
      icon: Twitter,
    },
  ].filter((item) => item.href);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch("/api/leads", {
        body: JSON.stringify({ email, storeId, consent }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Unable to join list right now");
      setStatus("success");
      setMessage("You're on the list.");
      setEmail("");
      setConsent(false);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Unable to join list right now");
    }
  }

  const storeLinks = [
    { label: "Home", href: `/storefront/${storeId}#top` },
    { label: "Shop", href: `/storefront/${storeId}#all-products` },
  ];
  const usefulLinks = [
    { label: "About Us", href: `/storefront/${storeId}/about` },
    { label: "Contact Us", href: `/storefront/${storeId}/contact` },
    { label: "Terms of Use", href: `/storefront/${storeId}/terms` },
    { label: "Return Policy", href: `/storefront/${storeId}/return-policy` },
  ];

  return (
    <footer
      className="mt-16 bg-cover bg-center text-white"
      style={{ backgroundImage: `url("${storeDetails.metadata?.storefront_footer_image || '/Banner.png'}")` }}
    >
      <div className="bg-[#061400]/20">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-5 gap-y-8 px-4 py-12 [&>div]:min-w-0 [&>div:first-child]:col-span-2 [&>div:last-child]:col-span-2 md:grid-cols-[1.2fr_0.8fr_0.9fr_1.25fr] md:gap-10 md:[&>div:first-child]:col-span-1 md:[&>div:last-child]:col-span-1 lg:px-8">
          <div>
            <div className="mb-8 flex items-center gap-3">
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  alt={storeDetails.store_name}
                  width={56}
                  height={56}
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-white/20"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/20">
                  <Store className="h-5 w-5" />
                </div>
              )}
              <p className="text-base font-semibold">{storeDetails.store_name}</p>
            </div>
            {storeDetails.store_description && (
              <p className="mb-7 max-w-xs text-sm leading-6 text-white/70">
                {storeDetails.store_description}
              </p>
            )}
            <div className="space-y-4 text-sm text-white/70">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {[storeDetails.metadata?.address, storeDetails.metadata?.city, storeDetails.metadata?.state, storeDetails.metadata?.country]
                    .filter(Boolean)
                    .join(", ") || "Store address unavailable"}
                </span>
              </div>
              {storeDetails.metadata?.phone && (
                <a href={`tel:${storeDetails.metadata.phone}`} className="flex items-center gap-3 hover:text-white">
                  <Phone className="h-4 w-4" />
                  {storeDetails.metadata.phone}
                </a>
              )}
            </div>
            <div className="mt-7 flex items-center gap-3">
              {socialLinks.length > 0 ? (
                socialLinks.map(({ label, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white/75 transition-colors hover:border-white hover:text-white"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))
              ) : storeDetails.metadata?.phone ? (
                <a
                  href={`https://wa.me/${storeDetails.metadata.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Contact store"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white/75 transition-colors hover:border-white hover:text-white"
                >
                  <Mail className="h-4 w-4" />
                </a>
              ) : null}
            </div>
          </div>

          <FooterLinkColumn title="Store Links" links={storeLinks} variant="dark" />
          <FooterLinkColumn title="Useful Links" links={usefulLinks} variant="dark" />

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-white">
              Stay Updated
            </h3>
            <p className="mt-4 text-sm leading-6 text-white/70">
              Get new arrivals, restocks and store updates from {storeDetails.store_name}.
            </p>
            <form onSubmit={handleSubmit} className="mt-5 w-full min-w-0">
              <div className="flex w-full min-w-0 flex-col gap-2 rounded-2xl border border-white/20 bg-white/10 p-2 shadow-sm backdrop-blur sm:flex-row lg:flex-col xl:flex-row">
                <Input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  required
                  placeholder="Enter your email"
                  className="h-11 w-full min-w-0 flex-1 rounded-xl border-0 bg-white px-4 text-base text-[#111827] shadow-none focus-visible:ring-0 sm:text-sm"
                />
                <Button
                  type="submit"
                  disabled={status === "loading"}
                  className="h-11 w-full shrink-0 rounded-xl bg-[var(--store-primary)] px-5 text-sm font-semibold text-[var(--store-button-text)] hover:brightness-90 sm:w-auto"
                >
                  {status === "loading" ? "..." : "Join"}
                </Button>
              </div>
              <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-white/70">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  required
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--store-secondary)]"
                />
                <span>I agree to receive email updates from {storeDetails.store_name}.</span>
              </label>
              {message && (
                <p className={`mt-2 text-xs ${status === "error" ? "text-red-200" : "text-white/80"}`}>
                  {message}
                </p>
              )}
            </form>
          </div>
        </div>
        <div className="border-t border-white/15">
          <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 py-5 text-center text-xs text-white/65 md:flex-row md:items-center md:justify-between md:text-left lg:px-8">
            <p>{storeDetails.store_name} © {new Date().getFullYear()}</p>
            <p>
              Powered by{" "}
              <a
                href="https://swiftree.app"
                className="font-semibold text-white hover:underline"
              >
                Swiftree
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FoodStorefrontFooter({
  storeId,
  storeDetails,
  logoUrl,
}: Pick<V2TemplateProps, "storeId" | "storeDetails" | "logoUrl">) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const normalizeExternalUrl = (value?: string | null) => {
    if (!value) return null;
    if (value.startsWith("http://") || value.startsWith("https://")) return value;
    return `https://${value}`;
  };

  const formatFooterTime = (value: string) => {
    const [hourValue, minuteValue] = value.split(":").map(Number);
    if (Number.isNaN(hourValue) || Number.isNaN(minuteValue)) return value;
    const period = hourValue >= 12 ? "PM" : "AM";
    const hour = hourValue % 12 || 12;
    return `${String(hour).padStart(2, "0")}:${String(minuteValue).padStart(2, "0")} ${period}`;
  };

  const workingHours = storeDetails.availability?.length
    ? storeDetails.availability.slice(0, 4).map((entry) => ({
        day: entry.day,
        hours: `${formatFooterTime(entry.openTime)} - ${formatFooterTime(entry.closeTime)}`,
      }))
    : [];

  const socialLinks = [
    {
      label: "Instagram",
      href: normalizeExternalUrl(storeDetails.metadata?.instagram),
      icon: Instagram,
    },
    {
      label: "Facebook",
      href: normalizeExternalUrl(storeDetails.metadata?.facebook),
      icon: Facebook,
    },
    {
      label: "X",
      href: normalizeExternalUrl(storeDetails.metadata?.x || storeDetails.metadata?.twitter),
      icon: Twitter,
    },
  ].filter((item) => item.href);

  const addressParts = [
    storeDetails.metadata?.address,
    storeDetails.metadata?.city,
    storeDetails.metadata?.state,
    storeDetails.metadata?.country,
  ].filter(Boolean);
  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch("/api/leads", {
        body: JSON.stringify({ email, storeId, consent }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.message || "Unable to join list right now");
      setStatus("success");
      setMessage("You're on the list.");
      setEmail("");
      setConsent(false);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Unable to join list right now");
    }
  }

  return (
    <footer
      className="mt-16 bg-cover bg-center text-white"
      style={{ backgroundImage: `url("${storeDetails.metadata?.storefront_footer_image || '/Banner.png'}")` }}
    >
      <div className="bg-[#061400]/20">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-5 gap-y-8 px-4 py-12 [&>div]:min-w-0 [&>div:first-child]:col-span-2 [&>div:nth-child(4)]:col-span-2 [&>div:last-child]:col-span-2 md:gap-10 md:[&>div:first-child]:col-span-1 md:[&>div:nth-child(4)]:col-span-1 md:[&>div:last-child]:col-span-1 lg:grid-cols-[1.25fr_1fr_0.85fr_1fr_1.25fr] lg:px-8">
          <div>
            <div className="mb-5 flex items-center gap-3">
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  alt={storeDetails.store_name}
                  width={48}
                  height={48}
                  className="h-12 w-12 rounded-full object-cover ring-2 ring-white/20"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/20">
                  <Store className="h-5 w-5" />
                </div>
              )}
              <div>
                <p className="text-base font-semibold">{storeDetails.store_name}</p>
                <p className="text-xs text-white/65">{storeDetails.business_type}</p>
              </div>
            </div>
            <p className="max-w-xs text-sm leading-6 text-white/70">
              {storeDetails.store_description || "Fresh meals available for pickup and vendor delivery."}
            </p>
            {storeDetails.metadata?.phone && (
              <a href={`tel:${storeDetails.metadata.phone}`} className="mt-5 flex items-center gap-3 text-sm text-white/75 hover:text-white">
                <Phone className="h-4 w-4" />
                {storeDetails.metadata.phone}
              </a>
            )}
            <div className="mt-5 flex items-center gap-3">
              {socialLinks.length > 0 ? (
                socialLinks.map(({ label, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white/75 transition-colors hover:border-white hover:text-white"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))
              ) : storeDetails.metadata?.phone ? (
                <a
                  href={`https://wa.me/${storeDetails.metadata.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Contact store"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white/75 transition-colors hover:border-white hover:text-white"
                >
                  <Mail className="h-4 w-4" />
                </a>
              ) : null}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide">Working Hours</h3>
            <div className="mt-5 space-y-4">
              {workingHours.map((entry) => (
                <div key={`${entry.day}-${entry.hours}`} className="text-sm">
                  <p className="font-semibold text-white">{entry.day}</p>
                  <p className="mt-1 text-white/65">{entry.hours}</p>
                </div>
              ))}
              {workingHours.length === 0 && <p className="text-sm text-white/65">Working hours not set</p>}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide">Delivery Type</h3>
            <div className="mt-5 space-y-3 text-sm text-white/70">
              <p className="flex items-center gap-2">
                <Store className="h-4 w-4" />
                Pickup
              </p>
              <p className="flex items-center gap-2">
                <Truck className="h-4 w-4" />
                Vendor Delivery
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide">Locations</h3>
            <div className="mt-5 space-y-3 text-sm text-white/70">
              {(addressParts.length > 0 ? [addressParts.join(", ")] : []).map((item) => (
                <p key={item} className="flex gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{item}</span>
                </p>
              ))}
              {addressParts.length === 0 && <p className="text-sm text-white/65">Store address unavailable</p>}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide">Stay Updated</h3>
            <p className="mt-4 text-sm leading-6 text-white/70">
              Get menu updates and fresh offers from {storeDetails.store_name}.
            </p>
            <form onSubmit={handleSubmit} className="mt-5 w-full min-w-0">
              <div className="flex w-full min-w-0 flex-col gap-2 rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur sm:flex-row lg:flex-col xl:flex-row">
                <Input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  required
                  placeholder="Enter your email"
                  className="h-11 w-full min-w-0 flex-1 rounded-xl border-0 bg-white text-base text-[#111827] shadow-none focus-visible:ring-0 sm:text-sm"
                />
                <Button
                  type="submit"
                  disabled={status === "loading"}
                  className="h-11 w-full shrink-0 rounded-xl bg-[var(--store-primary)] px-5 text-sm font-semibold text-[var(--store-button-text)] hover:brightness-90 sm:w-auto"
                >
                  {status === "loading" ? "..." : "Join"}
                </Button>
              </div>
              <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-white/70">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  required
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--store-secondary)]"
                />
                <span>I agree to receive email updates from {storeDetails.store_name}.</span>
              </label>
              {message && (
                <p className={`mt-2 text-xs ${status === "error" ? "text-red-200" : "text-white/80"}`}>
                  {message}
                </p>
              )}
            </form>
          </div>
        </div>

        <div className="border-t border-white/15">
          <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 py-5 text-center text-xs text-white/65 md:flex-row md:items-center md:justify-between md:text-left lg:px-8">
            <p>{storeDetails.store_name} © {new Date().getFullYear()}</p>
            <p>
              Powered by{" "}
              <a href="https://swiftree.app" className="font-semibold text-white hover:underline">
                Swiftree
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterLinkColumn({
  title,
  links,
  variant = "light",
}: {
  title: string;
  links: { label: string; href: string }[];
  variant?: "light" | "dark";
}) {
  const isDark = variant === "dark";

  return (
    <div>
      <h3 className={`text-sm font-bold uppercase tracking-wide ${isDark ? "text-white" : "text-[#272B2A]"}`}>
        {title}
      </h3>
      <ul className={`mt-6 space-y-4 text-sm font-medium ${isDark ? "text-white/70" : "text-[#666D69]"}`}>
        {links.map((link) => (
          <li key={link.label}>
            <Link href={link.href} className={`transition-colors ${isDark ? "hover:text-white" : "hover:text-[var(--store-primary)]"}`}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Retail Storefront (KM Taylor inspired) ───────────────────────────────────

function V2RetailStorefront({
  storeId,
  storeDetails,
  listings,
  ratings,
  searchQuery,
  setSearchQuery,
  toggleCart,
  showCart,
  logoUrl,
  bannerUrl,
  filteredProducts,
  allProducts,
  isLoadingProducts,
  handleAddToCart,
}: V2RetailTemplateProps) {
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [heroBannerIndex, setHeroBannerIndex] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);
  const [priceFilter, setPriceFilter] = useState<"none" | "low-high" | "high-low" | "custom">("none");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const productsPerPage = 12;

  useEffect(() => {
    sessionStorage.setItem(`storefront_brand_${storeId}`, JSON.stringify({
      name: storeDetails.store_name,
      logo: logoUrl,
    }));
    sessionStorage.setItem(`storefront_theme_${storeId}`, JSON.stringify(storeDetails.metadata?.brand_color || {}));
  }, [storeId, storeDetails.store_name, storeDetails.metadata?.brand_color, logoUrl]);

  useEffect(() => {
    if (typeof window === "undefined" || allProducts.length === 0) return;
    sessionStorage.setItem(`storefront_products_${storeId}`, JSON.stringify(allProducts));
  }, [allProducts, storeId]);

  const collectionNames = new Map<string, string>();
  allProducts.forEach((product) => {
    const collectionName = product.collection_name?.trim();
    if (!collectionName) return;
    const key = collectionName.toLocaleLowerCase();
    if (!collectionNames.has(key)) collectionNames.set(key, collectionName);
  });
  const categories = ["All", ...collectionNames.values()];
  const collectionTabKey = JSON.stringify([...collectionNames.keys()]);

  useEffect(() => {
    setCurrentPage(1);
    const availableCollections = JSON.parse(collectionTabKey) as string[];
    if (activeCategory !== "All" && !availableCollections.includes(activeCategory.toLocaleLowerCase())) {
      setActiveCategory("All");
    }
  }, [activeCategory, collectionTabKey]);

  const configuredBannerImages = storeDetails.banner_images?.length
    ? storeDetails.banner_images
    : storeDetails.metadata?.storefront_banner_images || [];
  const configuredSlides: Array<{ image: string; title?: string; description?: string }> = storeDetails.metadata?.storefront_carousel_slides?.length
    ? storeDetails.metadata.storefront_carousel_slides
    : configuredBannerImages.map((image) => ({ image }));
  const useRetailCarousel = (storeDetails.banner_style || storeDetails.metadata?.storefront_banner_style) === "carousel";
  const heroBanners: { image: string | null; headline: string; sub: string }[] = useRetailCarousel && configuredSlides.length > 0
    ? configuredSlides.map((slide, index) => ({
        image: getImageUrl(slide.image),
        headline: slide.title || (index === 0 ? storeDetails.store_name : `${storeDetails.store_name} Collection`),
        sub: slide.description || "",
      }))
    : [{
        image: getImageUrl(configuredBannerImages[0] || storeDetails.banner) || bannerUrl,
        headline: storeDetails.store_name,
        sub: storeDetails.store_description || "Shop curated products and checkout securely.",
      }];

  const prevBanner = () =>
    setHeroBannerIndex((i) => (i === 0 ? heroBanners.length - 1 : i - 1));
  const nextBanner = () =>
    setHeroBannerIndex((i) => (i === heroBanners.length - 1 ? 0 : i + 1));

  useEffect(() => {
    const t = setInterval(nextBanner, 5000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroBanners.length]);

  const baseProducts = searchQuery.trim()
    ? filteredProducts
    : allProducts;
  const categoryProducts = activeCategory === "All"
    ? baseProducts
    : baseProducts.filter((product) =>
        product.collection_name?.trim().toLocaleLowerCase() === activeCategory.toLocaleLowerCase()
      );
  const minPriceValue = Number(minPrice);
  const maxPriceValue = Number(maxPrice);
  const displayProducts = [...categoryProducts]
    .filter((product) => {
      if (priceFilter !== "custom") return true;
      const aboveMin = minPrice ? product.product_price >= minPriceValue : true;
      const belowMax = maxPrice ? product.product_price <= maxPriceValue : true;
      return aboveMin && belowMax;
    })
    .sort((a, b) => {
      if (priceFilter === "low-high") return a.product_price - b.product_price;
      if (priceFilter === "high-low") return b.product_price - a.product_price;
      return 0;
    });
  const totalPages = Math.max(1, Math.ceil(displayProducts.length / productsPerPage));
  const paginatedProducts = displayProducts.slice(
    (currentPage - 1) * productsPerPage,
    currentPage * productsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeCategory, priceFilter, minPrice, maxPrice]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  return (
    <div id="top" data-storefront-theme className="min-h-screen overflow-x-hidden bg-white text-[var(--store-text)]" style={storefrontThemeStyle(storeDetails)}>
      <StoreAnnouncement storeDetails={storeDetails} />
      <V2StoreHeader
        storeDetails={storeDetails}
        logoUrl={logoUrl}
        searchItems={allProducts.map(product => ({
          id: product.id,
          name: product.product_name,
          onSelect: () => {
            sessionStorage.setItem(`storefront_product_${storeId}_${product.id}`, JSON.stringify(product));
            window.location.href = `/storefront/${storeId}/product/${product.id}`;
          },
        }))}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        toggleCart={toggleCart}
        showMobileSearch={showMobileSearch}
        setShowMobileSearch={setShowMobileSearch}
      />

      <main>
        {showCart ? (
          <div className="mx-auto max-w-2xl px-4 py-8">
            <CartView />
          </div>
        ) : (
          <>
            {/* ── Retail reference hero ── */}
            <section className="relative h-[520px] overflow-hidden bg-[#061400] md:h-[680px]">
              {heroBanners.map((banner, index) => (
                <div
                  key={index}
                  className={`absolute inset-0 transition-opacity duration-700 ${
                    index === heroBannerIndex ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  <Image
                    src={banner.image || Banner}
                    alt={banner.headline}
                    fill
                    priority={index === 0}
                    className="object-cover opacity-60"
                    sizes="100vw"
                  />
                  <div className="absolute inset-0 bg-black/30" />
                  <div className="relative z-10 flex h-full items-center justify-center px-6 text-center">
                    <div className="max-w-2xl text-white">
                      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.35em] text-white/90">
                        {storeDetails.business_type || "Shop with us"}
                      </p>
                      <h1 className="text-4xl font-bold uppercase leading-[0.95] tracking-tight md:text-7xl">
                        {banner.headline}
                      </h1>
                      {banner.sub && <p className="mx-auto mt-5 max-w-xl text-base text-white/90 md:text-xl">{banner.sub}</p>}
                      <button
                        type="button"
                        onClick={() => document.getElementById("all-products")?.scrollIntoView({ behavior: "smooth" })}
                        className="mt-8 min-w-48 bg-white px-7 py-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#111827] transition-opacity hover:opacity-90"
                      >
                        Shop now
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {heroBanners.length > 1 && <button
                onClick={prevBanner}
                className="absolute left-4 top-1/2 z-10 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/30"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>}
              {heroBanners.length > 1 && <button
                onClick={nextBanner}
                className="absolute right-4 top-1/2 z-10 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/30"
              >
                <ChevronRight className="h-5 w-5" />
              </button>}

              {heroBanners.length > 1 && <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 gap-2">
                {heroBanners.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setHeroBannerIndex(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === heroBannerIndex ? "w-6 bg-white" : "w-1.5 bg-white/40"
                    }`}
                  />
                ))}
              </div>}
            </section>

            {/* ── Brand panel ── */}
            <section className="relative mx-auto mt-12 flex min-h-[270px] max-w-7xl items-center overflow-hidden px-6 py-10 lg:mt-16 lg:min-h-[390px] lg:px-16" style={{ backgroundColor: "var(--store-accent)" }}>
              <div className="relative z-10 max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.3em]" style={{ color: "var(--store-primary)" }}>{storeDetails.store_name}</p>
                <h2 className="mt-5 text-4xl font-semibold leading-tight text-[#111827] md:text-6xl">{storeDetails.store_description || "Discover something made for you."}</h2>
              </div>
              {bannerUrl && <Image src={bannerUrl} alt="" fill className="object-cover object-right opacity-20" sizes="50vw" />}
            </section>

            {/* ── Product tabs ── */}
            <section className="mx-auto max-w-7xl px-4 pt-16 lg:px-8" id="products">
              <div className="text-center">
                <h2 className="text-3xl font-semibold uppercase tracking-wide md:text-5xl">Our Products</h2>
                <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-[#6B7280]">{storeDetails.store_description || "Explore our collection and find what suits your style and needs."}</p>
              </div>
              <div className="mt-10 flex justify-center gap-6 overflow-x-auto border-b border-[#ECECEC] pb-0 sm:gap-12">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setActiveCategory(cat);
                      setCurrentPage(1);
                    }}
                    className={`shrink-0 border-b-4 px-2 pb-4 text-xs font-bold uppercase transition-colors sm:text-sm ${
                      activeCategory === cat
                        ? "border-[var(--store-primary)] text-[#111827]"
                        : "border-transparent text-[#71717A] hover:text-[var(--store-primary)]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </section>

            {/* ── All Products ── */}
            <section id="all-products" className="mx-auto max-w-7xl px-4 pt-10 lg:px-8">
              <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-xl font-bold">
                    {searchQuery ? `Results for "${searchQuery}"` : activeCategory === "All" ? "All Products" : activeCategory}
                  </h2>
                  <p className="text-sm text-[#6B7280]">
                    {displayProducts.length} item{displayProducts.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <div className="relative">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full border-[var(--store-accent)] text-[var(--store-primary)] hover:bg-[var(--store-accent)] md:inline-flex gap-2"
                    onClick={() => setFilterOpen((open) => !open)}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Filter
                  </Button>
                  {filterOpen && (
                    <div className="absolute right-0 top-11 z-10 w-[280px] rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-xl">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-sm font-semibold text-[#111827]">Price filter</p>
                        <button type="button" aria-label="Clear price filter" title="Clear price filter" className="flex h-8 w-8 items-center justify-center rounded hover:bg-gray-100" onClick={() => {
                          setPriceFilter("none");
                          setMinPrice("");
                          setMaxPrice("");
                          setFilterOpen(false);
                        }}><X className="h-4 w-4" /></button>
                      </div>
                      <div className="grid gap-2">
                        {[
                          ["none", "Default"],
                          ["low-high", "Price: low to high"],
                          ["high-low", "Price: high to low"],
                          ["custom", "Custom range"],
                        ].map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setPriceFilter(value as typeof priceFilter)}
                            className={`rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                              priceFilter === value
                                ? "bg-[var(--store-primary)] text-[var(--store-button-text)]"
                                : "bg-[#F9FAFB] text-[#374151] hover:bg-[var(--store-accent)]"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {priceFilter === "custom" && (
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Input
                            type="number"
                            min="0"
                            value={minPrice}
                            onChange={(event) => setMinPrice(event.target.value)}
                            placeholder="Min"
                            className="h-10 rounded-xl border-[#E5E7EB]"
                          />
                          <Input
                            type="number"
                            min="0"
                            value={maxPrice}
                            onChange={(event) => setMaxPrice(event.target.value)}
                            placeholder="Max"
                            className="h-10 rounded-xl border-[#E5E7EB]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {isLoadingProducts ? (
                <div className="py-20 text-center text-sm text-[#9CA3AF]">Loading products...</div>
              ) : displayProducts.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#9CA3AF]">
                  {currentBranchSelection(storeId) && currentBranchSelection(storeId) !== "all"
                    ? "No products are available at this branch yet."
                    : "No products found."}
                </div>
              ) : (
                <>
                  <div className="grid w-full min-w-0 grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                    {paginatedProducts.map((product) => (
                      <RetailProductCard
                        key={product.id}
                        product={product}
                        storeId={storeId}
                      />
                    ))}
                  </div>
                  {totalPages > 1 && (
                    <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-[#F1F1F1] pt-5 sm:flex-row">
                      <p className="text-sm text-[#6B7280]">
                        Page {currentPage} of {totalPages}
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full border-[var(--store-accent)] text-[var(--store-primary)]"
                          onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                          disabled={currentPage === 1}
                        >
                          Previous
                        </Button>
                        {Array.from({ length: totalPages }).map((_, index) => {
                          const page = index + 1;
                          return (
                            <button
                              key={page}
                              type="button"
                              onClick={() => setCurrentPage(page)}
                              className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-medium ${
                                currentPage === page
                                  ? "bg-[var(--store-primary)] text-[var(--store-button-text)]"
                                  : "border border-[#E5E7EB] text-[#374151] hover:border-[var(--store-primary)]/40"
                              }`}
                            >
                              {page}
                            </button>
                          );
                        })}
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full border-[var(--store-accent)] text-[var(--store-primary)]"
                          onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                          disabled={currentPage === totalPages}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            <RetailStorefrontFooter
              storeId={storeId}
              storeDetails={storeDetails}
              logoUrl={logoUrl}
            />
          </>
        )}
      </main>
    </div>
  );
}

// ─── Retail Product Card ──────────────────────────────────────────────────────

function RetailProductCard({
  product,
  storeId,
}: {
  product: Product;
  storeId: string;
}) {
  const hasVariants = (() => {
    try {
      const v = typeof product.variants === "string"
        ? JSON.parse(product.variants)
        : product.variants;
      return Array.isArray(v) && v.length > 0;
    } catch {
      return false;
    }
  })();

  return (
    <Link
      href={`/storefront/${storeId}/product/${product.id}`}
      onClick={() => sessionStorage.setItem(`storefront_product_${storeId}_${product.id}`, JSON.stringify(product))}
      className="group block min-w-0"
    >
      <div className="min-w-0 overflow-hidden bg-white">
        <div className="relative aspect-[0.88] overflow-hidden bg-[#F3F1ED]">
          <Image
            src={product.product_images[0] || Banner}
            alt={product.product_name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
          {product.product_quantity === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/25">
              <span className="bg-white px-3 py-1 text-xs font-semibold text-[#374151]">
                Sold Out
              </span>
            </div>
          )}
          <button
            type="button"
            aria-label={`Add ${product.product_name} to wishlist`}
            onClick={(event) => event.stopPropagation()}
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center bg-white text-xl text-[#71717A]"
          >
            ♡
          </button>
        </div>
        <div className="pt-4">
          <p className="min-w-0 break-words line-clamp-2 text-base leading-snug text-[#111827]">
            {product.product_name}
          </p>
          <div className="mt-2 min-w-0">
            <p className="text-sm font-bold text-[#111827]">{product.branch_price_varies && <span className="mr-1 font-normal text-[#6B7280]">From</span>}{formatStoreCurrency(product.product_price)}</p>
            {Number(product.discount_amount || 0) > 0 && <div className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-[#777]">
              <span className="line-through">{formatStoreCurrency(product.original_product_price ?? product.product_price + Number(product.discount_amount))}</span>
              <span>-{formatStoreCurrency(Number(product.discount_amount))}</span>
            </div>}
          </div>
          <span className="mt-2 inline-block min-w-0 break-words border-b border-[#D1D5DB] pb-1 text-sm text-[#555]">
            {product.product_quantity === 0 ? "Sold out" : hasVariants ? "Select options" : "View product"}
          </span>
        </div>
      </div>
    </Link>
  );
}

// ─── Food Storefront (Daash / CitySubs inspired) ──────────────────────────────

function V2FoodStorefront({
  storeId,
  storeDetails,
  listings,
  ratings,
  searchQuery,
  setSearchQuery,
  toggleCart,
  showCart,
  logoUrl,
  bannerUrl,
  foodItems,
  isLoadingProducts,
}: V2FoodTemplateProps) {
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All meals");
  const [searchedFood, setSearchedFood] = useState<FoodItem | null>(null);
  const foodSearchItems = foodItems.map(item => ({ id: item.uid, name: item.name, onSelect: () => setSearchedFood(item) }));
  const [fulfillmentMode, setFulfillmentMode] = useState<"pickup" | "delivery">("pickup");
  useEffect(() => {
    sessionStorage.setItem(`storefront_brand_${storeId}`, JSON.stringify({
      name: storeDetails.store_name,
      logo: logoUrl,
    }));
  }, [storeId, storeDetails.store_name, logoUrl]);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const getFoodCollections = (item: FoodItem) =>
    (Array.isArray(item.category) ? item.category : [item.category])
      .filter((name): name is string => typeof name === "string")
      .map((name) => name.trim())
      .filter(Boolean);
  const categoriesByKey = new Map<string, string>();
  foodItems.forEach((item) => {
    getFoodCollections(item).forEach((name) => {
      const key = name.toLocaleLowerCase();
      if (!categoriesByKey.has(key)) categoriesByKey.set(key, name);
    });
  });
  const categories = Array.from(categoriesByKey.values());

  const visibleItems = activeCategory === "All meals"
    ? foodItems
    : foodItems.filter((item) =>
        getFoodCollections(item).some((name) => name.toLocaleLowerCase() === activeCategory.toLocaleLowerCase())
      );

  return (
    <div data-storefront-theme className="min-h-screen overflow-x-hidden bg-white text-[var(--store-text)]" style={storefrontThemeStyle(storeDetails)}>
      <StoreAnnouncement storeDetails={storeDetails} />
      <V2StoreHeader
        storeDetails={storeDetails}
        logoUrl={logoUrl}
        searchItems={foodSearchItems}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        toggleCart={toggleCart}
        showMobileSearch={showMobileSearch}
        setShowMobileSearch={setShowMobileSearch}
      />

      {showCart ? (
        <main className="mx-auto max-w-2xl px-4 py-6 lg:px-6">
          <CartView />
        </main>
      ) : (
        <main>
          <section className="relative h-[300px] overflow-hidden md:h-[380px]">
            {(storeDetails.banner_style || storeDetails.metadata?.storefront_banner_style) === "carousel" ? (
              <BannerCarousel
                slides={(storeDetails.metadata?.storefront_carousel_slides?.length
                  ? storeDetails.metadata.storefront_carousel_slides
                  : (storeDetails.banner_images?.length ? storeDetails.banner_images : storeDetails.metadata?.storefront_banner_images || []).map((image) => ({ image })))
                  .map((slide) => ({ ...slide, image: getImageUrl(slide.image) || slide.image }))}
                autoplayInterval={5000}
              />
            ) : (
              <Image
                src={bannerUrl || Banner}
                alt={`${storeDetails.store_name} banner`}
                fill
                priority
                className="object-cover"
                sizes="100vw"
              />
            )}
            <div className="absolute inset-0 bg-black/15" />
          </section>

          <section className="mx-auto max-w-7xl px-4 py-7 lg:px-6">
            <div className="flex flex-col gap-4 border-b border-[#ECECEC] pb-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="text-2xl font-semibold text-[#111827] sm:text-3xl">
                  {storeDetails.store_name}
                  {storeDetails.metadata?.city ? ` - ${storeDetails.metadata.city}` : ""}
                </h1>
                <p className="mt-2 flex items-center gap-1 text-sm text-[#71717A]">
                  <MapPin className="h-4 w-4" />
                  {storeDetails.metadata?.address || "Store location"}
                </p>
              </div>
              <div className="inline-flex w-fit rounded-full bg-[#F1F3F1] p-1 text-sm">
                {(["pickup", "delivery"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      setFulfillmentMode(mode);
                      setShowLocationModal(true);
                    }}
                    className={`rounded-full px-5 py-2 capitalize transition ${fulfillmentMode === mode ? "bg-[var(--store-primary)] text-[var(--store-button-text)] shadow-sm" : "text-[#71717A]"}`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-7 grid min-w-0 gap-7 lg:grid-cols-[190px_1fr]">
              <aside className="lg:block">
                <div className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-24 lg:block lg:space-y-2 lg:overflow-visible">
                  {["All meals", ...categories].map((category) => (
                    <button
                      key={category}
                      onClick={() => setActiveCategory(category)}
                      className={`shrink-0 rounded-full px-5 py-3 text-left text-sm font-medium transition lg:block lg:w-full ${activeCategory === category ? "bg-[#111827] text-white" : "text-[#111827] hover:bg-[#F6F7F6]"}`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </aside>

              <div className="min-w-0">
                <div className="mb-6 flex flex-col gap-3 border-b border-[#ECECEC] pb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold">{activeCategory}</h2>
                    {searchQuery && <p className="mt-1 text-sm text-[#71717A]">Showing results for “{searchQuery}”</p>}
                  </div>
                  <div className="relative w-full min-w-0 sm:w-80">
                    <ProductSearch value={searchQuery} onChange={setSearchQuery} items={foodSearchItems} />
                  </div>
                </div>
                <FoodProductGrid
                  items={visibleItems}
                  isLoading={isLoadingProducts}
                  searchQuery={searchQuery.trim()}
                  emptyMessage={currentBranchSelection(storeId) && currentBranchSelection(storeId) !== "all"
                    ? "No food items are available at this branch yet."
                    : "No food items available right now."}
                />
                <FoodItemModal item={searchedFood} open={searchedFood !== null} onOpenChange={open => { if (!open) setSearchedFood(null); }} />
              </div>
            </div>
          </section>
          <FoodStorefrontFooter
            storeId={storeId}
            storeDetails={storeDetails}
            logoUrl={logoUrl}
          />

          <Dialog open={showLocationModal} onOpenChange={setShowLocationModal}>
            <DialogOverlay className="backdrop-blur-sm" />
            <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl border-0 p-6 sm:max-w-xl sm:p-8">
              <DialogHeader>
                <DialogTitle className="text-2xl font-semibold">Select location</DialogTitle>
              </DialogHeader>

              <div className="mt-2 flex rounded-full bg-[#F1F2F3] p-1">
                {(["pickup", "delivery"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFulfillmentMode(mode)}
                    className={`flex-1 rounded-full px-4 py-3 text-sm font-medium capitalize transition ${fulfillmentMode === mode ? "bg-white text-[#111827] shadow-sm" : "text-[#71717A]"}`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {fulfillmentMode === "pickup" ? (
                <div className="mt-5 divide-y divide-[#ECECEC] rounded-2xl border border-[#ECECEC]">
                  <div className="flex items-start justify-between gap-4 p-5">
                    <div>
                      <p className="text-base font-semibold">{storeDetails.store_name}</p>
                      <p className="mt-2 text-sm text-[#71717A]">
                        <MapPin className="mr-1 inline h-4 w-4" />
                        {[storeDetails.metadata?.address, storeDetails.metadata?.city, storeDetails.metadata?.state, storeDetails.metadata?.country]
                          .filter(Boolean)
                          .join(", ") || "Pickup location unavailable"}
                      </p>
                    </div>
                    <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--store-primary)]">
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--store-primary)]" />
                    </span>
                  </div>
                  <div className="p-5">
                    <Button type="button" className="w-full rounded-full bg-[var(--store-primary)] hover:brightness-90" onClick={() => setShowLocationModal(false)}>
                      Order for pickup
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  <div>
                    <Label className="mb-2 block text-sm">Delivery address</Label>
                    <Input
                      value={deliveryAddress}
                      onChange={(event) => setDeliveryAddress(event.target.value)}
                      placeholder="Enter your delivery address"
                      className="h-12 rounded-full bg-[#F1F2F3] px-5"
                    />
                  </div>
                  <div>
                    <Label className="mb-2 block text-sm">City</Label>
                    <Input
                      value={deliveryCity}
                      onChange={(event) => setDeliveryCity(event.target.value)}
                      placeholder="Enter your city"
                      className="h-12 rounded-full bg-[#F1F2F3] px-5"
                    />
                  </div>
                  <Button
                    type="button"
                    disabled={!deliveryAddress.trim()}
                    className="h-12 w-full rounded-full bg-[var(--store-primary)] hover:brightness-90"
                    onClick={() => setShowLocationModal(false)}
                  >
                    Continue with delivery
                  </Button>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </main>
      )}
    </div>
  );
}

// ─── Event Storefront (Tix Africa inspired) ───────────────────────────────────

function V2EventStorefront({
  storeId,
  storeDetails,
  searchQuery,
  setSearchQuery,
  showCart,
  logoUrl,
  events,
  isLoadingEvents,
  eventsError,
}: V2EventTemplateProps) {
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || "");
  const [ticketQuantities, setTicketQuantities] = useState<Record<string, number>>({});
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [showTicketCheckout, setShowTicketCheckout] = useState(false);
  const [ticketPaymentStep, setTicketPaymentStep] = useState(false);
  const [ticketPaymentMethods, setTicketPaymentMethods] = useState<Array<{ id: "paystack" | "seerbit"; name?: string }>>([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<"paystack" | "seerbit" | "">("");
  const [ticketCheckoutBusy, setTicketCheckoutBusy] = useState(false);
  const [ticketCheckoutError, setTicketCheckoutError] = useState("");
  const [ticketQuote, setTicketQuote] = useState<{ pricing: { original_items_total: number; discount_total: number; discounted_items_total: number; markup_total: number; platform_fee: number; total_amount: number }; currency: string } | null>(null);
  const [ticketQuoteError, setTicketQuoteError] = useState("");
  const [ticketQuoteRefresh, setTicketQuoteRefresh] = useState(0);
  const [placedTicketOrder, setPlacedTicketOrder] = useState<{ id: string; total: number; currency: string; free: boolean } | null>(null);
  const ticketCheckoutKey = useRef("");
  const [ticketCustomer, setTicketCustomer] = useState({
    firstName: "",
    lastName: "",
    email: "",
    whatsapp: "",
  });

  const selectedEvent = events.find((e) => e.id === selectedEventId) || events[0];
  const otherEvents = events.filter((e) => e.id !== selectedEvent?.id);
  const eventBannerSlides = (storeDetails.metadata?.storefront_carousel_slides?.length
    ? storeDetails.metadata.storefront_carousel_slides
    : (storeDetails.banner_images?.length ? storeDetails.banner_images : storeDetails.metadata?.storefront_banner_images || []).map((image) => ({ image })))
    .map((slide) => ({ ...slide, image: getImageUrl(slide.image) || slide.image }));
  const showEventBannerCarousel = (storeDetails.banner_style || storeDetails.metadata?.storefront_banner_style) === "carousel" && eventBannerSlides.length > 0;

  const activeTickets = selectedEvent?.tickets.filter((t) => t.type !== "invite") || [];

  const selectedTickets = activeTickets
    .map((t) => ({ ticket: t, quantity: ticketQuantities[t.id] || 0 }))
    .filter((item) => item.quantity > 0);

  const ticketSubtotal = selectedTickets.reduce(
    (sum, item) => sum + (item.ticket.price || 0) * item.quantity,
    0
  );
  const ticketTotal = ticketSubtotal;
  const totalTickets = selectedTickets.reduce((sum, item) => sum + item.quantity, 0);
  const selectedTicketEventId = selectedEvent?.id || "";
  const ticketSelectionKey = selectedTickets.map(({ ticket, quantity }) => `${ticket.id}:${quantity}`).join(",");
  const ticketCustomerIsComplete = Object.values(ticketCustomer).every((value) => value.trim().length > 0);

  useEffect(() => {
    if (events[0] && !events.some((event) => event.id === selectedEventId)) setSelectedEventId(events[0].id);
  }, [events, selectedEventId]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v2/payment-methods/stores/${encodeURIComponent(storeDetails.id)}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || result.status !== "success") throw new Error(result.message || "Payment methods are unavailable");
        const methods = (Array.isArray(result.data) ? result.data : [])
          .filter((method: { id?: string }) => method.id === "paystack" || method.id === "seerbit") as Array<{ id: "paystack" | "seerbit"; name?: string }>;
        if (!cancelled) {
          setTicketPaymentMethods(methods);
          setSelectedPaymentMethod((current) => current && methods.some((method) => method.id === current) ? current : methods[0]?.id || "");
        }
      })
      .catch((error) => {
        if (!cancelled) setTicketCheckoutError(error instanceof Error ? error.message : "Payment methods are unavailable");
      });
    return () => { cancelled = true; };
  }, [storeDetails.id]);

  useEffect(() => {
    if (!selectedTicketEventId || !ticketSelectionKey) {
      setTicketQuote(null);
      setTicketQuoteError("");
      return;
    }
    let cancelled = false;
    setTicketQuote(null);
    setTicketQuoteError("");
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/tickets/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            store_id: storeDetails.id,
            event_id: selectedTicketEventId,
            tickets: ticketSelectionKey.split(",").map((selection) => {
              const [ticket_type_id, quantity] = selection.split(":");
              return { ticket_type_id, quantity: Number(quantity) };
            }),
          }),
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok || result.status !== "success" || !result.data?.pricing) throw new Error(result.message || "Could not calculate ticket total");
        if (!cancelled) setTicketQuote({ pricing: result.data.pricing, currency: result.data.currency });
      } catch (error) {
        if (!cancelled) setTicketQuoteError(error instanceof Error ? error.message : "Could not calculate ticket total");
      }
    }, 180);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [selectedTicketEventId, storeDetails.id, ticketSelectionKey, ticketQuoteRefresh]);

  const createTicketOrder = async () => {
    if (!selectedEvent || !ticketCustomerIsComplete || !totalTickets || ticketCheckoutBusy) return;
    setTicketCheckoutBusy(true);
    setTicketCheckoutError("");
    try {
      if (!ticketCheckoutKey.current) ticketCheckoutKey.current = crypto.randomUUID();
      const freeOnly = selectedTickets.every(({ ticket }) => ticket.type === "free");
      if (!freeOnly && !selectedPaymentMethod) throw new Error("No payment method is currently available for this store.");
      const source = sessionStorage.getItem(`sales_source_${storeDetails.id}`) || "direct";
      const response = await fetch("/api/tickets/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store_id: storeDetails.id,
          event_id: selectedEvent.id,
          idempotency_key: ticketCheckoutKey.current,
          sales_channel: "website",
          sales_source: source,
          ...(!freeOnly ? { payment_method: selectedPaymentMethod } : {}),
          customer: {
            first_name: ticketCustomer.firstName.trim(),
            last_name: ticketCustomer.lastName.trim(),
            email: ticketCustomer.email.trim(),
            whatsapp: ticketCustomer.whatsapp.trim(),
          },
          tickets: selectedTickets.map(({ ticket, quantity }) => ({
            ticket_type_id: ticket.id,
            attendees: Array.from({ length: quantity }, () => ({
              first_name: ticketCustomer.firstName.trim(),
              last_name: ticketCustomer.lastName.trim(),
            })),
          })),
        }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success" || !result.data) throw new Error(result.message || "Unable to place ticket order");
      const order = result.data;
      if (order.authorization_url) {
        ticketCheckoutKey.current = "";
        localStorage.setItem("current_store_id", storeDetails.id);
        localStorage.setItem("ticket_checkout_email", ticketCustomer.email.trim());
        window.location.assign(order.authorization_url);
        return;
      }
      if (order.payment_status === "free" && order.order_status === "confirmed") {
        ticketCheckoutKey.current = "";
        setPlacedTicketOrder({ id: String(order.order_id), total: Number(order.total_amount || 0), currency: String(order.currency || "NGN"), free: true });
        return;
      }
      throw new Error("The order was created but no payment action was returned. Contact the store before retrying.");
    } catch (error) {
      setTicketCheckoutError(error instanceof Error ? error.message : "Unable to place ticket order");
    } finally {
      setTicketCheckoutBusy(false);
    }
  };

  const updateTicketQuantity = (ticketId: string, next: number, limit: number) => {
    ticketCheckoutKey.current = "";
    setTicketQuantities((cur) => ({
      ...cur,
      [ticketId]: Math.max(0, Math.min(next, limit)),
    }));
  };

  const resetForEvent = (eventId: string) => {
    ticketCheckoutKey.current = "";
    setSelectedEventId(eventId);
    setTicketQuantities({});
    setShowFullDescription(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const lowestPrice = activeTickets.reduce((min, t) => {
    if (t.type === "free") return min;
    return Math.min(min, t.price || Infinity);
  }, Infinity);

  const hasFreeTicket = activeTickets.some((t) => t.type === "free");

  const renderTicketPriceBreakdown = () => {
    const pricing = ticketQuote?.pricing;
    return <div className="mt-3 space-y-2 text-sm text-[#6B7280]">
      {selectedTickets.map(({ ticket, quantity }) => <div key={ticket.id} className="flex justify-between gap-4">
        <span>{quantity}× {ticket.name}</span>
        <span>{ticket.type === "free" ? "Free" : formatStoreCurrency((ticket.price || 0) * quantity)}</span>
      </div>)}
      <div className="flex justify-between border-t border-[#E8E8E8] pt-2"><span>Ticket subtotal</span><span>{formatStoreCurrency(pricing?.original_items_total ?? ticketTotal)}</span></div>
      {pricing && pricing.discount_total > 0 && <div className="flex justify-between"><span>Ticket discount</span><span>−{formatStoreCurrency(pricing.discount_total)}</span></div>}
      {pricing && pricing.discount_total > 0 && <div className="flex justify-between"><span>Discounted ticket total</span><span>{formatStoreCurrency(pricing.discounted_items_total)}</span></div>}
      {pricing && pricing.markup_total + pricing.platform_fee > 0 && <div className="flex justify-between"><span>Platform fee</span><span>{formatStoreCurrency(pricing.markup_total + pricing.platform_fee)}</span></div>}
      <div className="flex justify-between border-t border-[#E8E8E8] pt-2 font-semibold text-[#111827]"><span>Total</span>
        <span>{pricing ? (pricing.total_amount === 0 ? "Free" : formatStoreCurrency(pricing.total_amount)) : ticketTotal === 0 ? "Free" : formatStoreCurrency(ticketTotal)}</span>
      </div>
      {!pricing && ticketQuoteError && <div role="status" className="flex items-center justify-between gap-3 text-xs text-amber-700"><span>{ticketQuoteError}</span><button type="button" className="shrink-0 underline" onClick={() => setTicketQuoteRefresh((value) => value + 1)}>Retry</button></div>}
      {!pricing && !ticketQuoteError && <p role="status" className="text-xs text-[#6B7280]">Calculating fees and discounts…</p>}
    </div>;
  };

  return (
    <div data-storefront-theme className="min-h-screen overflow-x-hidden bg-[#F7F7F7] text-[var(--store-text)]" style={storefrontThemeStyle(storeDetails)}>
      <StoreAnnouncement storeDetails={storeDetails} />
      {/* ── Header ── */}
      <header className="sticky top-0 z-20 w-full border-b border-[#EBEBEB] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 lg:px-6">
          <Link href="#" className="flex items-center gap-2.5 shrink-0">
            {logoUrl ? (
              <Image
                src={logoUrl}
                alt={storeDetails.store_name}
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--store-primary)] text-white">
                <Ticket className="h-3.5 w-3.5" />
              </div>
            )}
            <span className="hidden text-sm font-bold sm:block">{storeDetails.store_name}</span>
          </Link>

          <div className="hidden flex-1 justify-center px-6 md:flex">
            <div className="relative w-full max-w-md">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events..."
                className="h-9 rounded-full border-[#E5E7EB] bg-[#F6F7F6] pl-9 pr-4 text-sm"
              />
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white md:hidden"
              onClick={() => setShowMobileSearch(!showMobileSearch)}
            >
              {showMobileSearch ? <X className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
            </button>
            <Link href={`/storefront/${storeDetails.id}/tickets`} className="whitespace-nowrap text-sm font-medium text-[var(--store-primary)]">My tickets</Link>
          </div>
        </div>

        {showMobileSearch && (
          <div className="border-t border-[#EBEBEB] px-4 py-2 md:hidden">
            <div className="relative">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search events..."
                autoFocus
                className="h-9 rounded-full border-[#E5E7EB] bg-[#F6F7F6] pl-9 pr-4 text-sm"
              />
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
            </div>
          </div>
        )}
      </header>

      {showCart ? (
        <div className="mx-auto max-w-2xl px-4 py-8">
          <CartView />
        </div>
      ) : (
        <main className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
          {showEventBannerCarousel && (
            <section className="relative mb-5 h-[260px] overflow-hidden rounded-2xl md:h-[340px]">
              <BannerCarousel slides={eventBannerSlides} autoplayInterval={5000} />
            </section>
          )}

          {isLoadingEvents ? <div className="py-24 text-center text-sm text-[#6B7280]">Loading events...</div>
            : eventsError ? <div role="alert" className="py-24 text-center text-sm text-red-600">{eventsError}</div>
              : !events.length ? <div className="py-24 text-center"><Ticket className="mx-auto mb-3 h-8 w-8 text-[#9CA3AF]" /><p className="font-semibold">No published events</p><p className="mt-1 text-sm text-[#6B7280]">Check back later for upcoming events.</p></div>
                : null}

          {selectedEvent && (
            <>
              {/* ── Breadcrumb ── */}
              <nav className="mb-4 flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                <span>Events</span>
                <ChevronRight className="h-3 w-3" />
                <span className="line-clamp-1 text-[#374151] font-medium">{selectedEvent.name}</span>
              </nav>

              {/* ── Main Event Layout ── */}
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">

                {/* ── Left Column ── */}
                <div className="space-y-5">

                  {/* Cover Image */}
                  <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#1A1A1A] md:aspect-[2/1]">
                    {selectedEvent.coverImage ? <Image
                      src={selectedEvent.coverImage}
                      alt={selectedEvent.name}
                      fill
                      priority
                      className="object-cover"
                      sizes="(max-width: 1024px) 100vw, 60vw"
                    /> : <div className="h-full w-full bg-[#F0F2F0]" aria-label="No event cover image" />}
                    {/* Price badge */}
                    <div className="absolute bottom-4 left-4">
                      <span className="rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-[#111827] shadow-sm">
                        {hasFreeTicket && lowestPrice === Infinity
                          ? "Free"
                          : hasFreeTicket
                            ? `From Free`
                            : lowestPrice !== Infinity
                              ? `From ${formatStoreCurrency(lowestPrice)}`
                              : "Tickets available"}
                      </span>
                    </div>
                  </div>

                  {/* Event Title + Quick Info */}
                  <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 md:p-6">
                    <h1 className="text-xl font-bold leading-snug md:text-2xl">
                      {selectedEvent.name}
                    </h1>

                    <div className="mt-4 space-y-3">
                      <div className="flex items-start gap-3 text-sm text-[#374151]">
                        <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[var(--store-primary)]" />
                        <span>{format(new Date(selectedEvent.startDate), "EEEE, MMMM d, yyyy")}</span>
                      </div>
                      <div className="flex items-start gap-3 text-sm text-[#374151]">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--store-primary)]" />
                        <span>{selectedEvent.startTime} – {selectedEvent.endTime}</span>
                      </div>
                      <div className="flex items-start gap-3 text-sm text-[#374151]">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--store-primary)]" />
                        <span>{selectedEvent.location}</span>
                      </div>
                    </div>

                    {/* Mobile CTA */}
                    <a href="#tickets" className="mt-5 block lg:hidden">
                      <Button className="h-11 w-full rounded-full bg-[var(--store-primary)] text-sm font-semibold hover:brightness-90">
                        Get a Ticket
                      </Button>
                    </a>
                  </div>

                  {/* About this event */}
                  {selectedEvent.description && (
                    <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 md:p-6">
                      <h2 className="mb-3 text-base font-bold">About this event</h2>
                      <div className={`text-sm leading-relaxed text-[#4B5563] ${!showFullDescription ? "line-clamp-5" : ""}`}>
                        {selectedEvent.description}
                      </div>
                      {selectedEvent.description.length > 300 && (
                        <button
                          onClick={() => setShowFullDescription(!showFullDescription)}
                          className="mt-2 text-xs font-semibold text-[var(--store-primary)] hover:underline"
                        >
                          {showFullDescription ? "Show less" : "Read more"}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Hosted by */}
                  <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 md:p-6">
                    <h2 className="mb-3 text-base font-bold">Hosted by</h2>
                    <div className="flex items-center gap-3">
                      {logoUrl ? (
                        <Image
                          src={logoUrl}
                          alt={storeDetails.store_name}
                          width={40}
                          height={40}
                          className="h-10 w-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--store-primary)]/10">
                          <Users className="h-5 w-5 text-[var(--store-primary)]" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold">{selectedEvent.organizerName || storeDetails.store_name}</p>
                        <p className="text-xs text-[#9CA3AF]">Event organizer</p>
                      </div>
                    </div>
                  </div>

                  {/* Location */}
                  <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 md:p-6">
                    <h2 className="mb-3 text-base font-bold">Location</h2>
                    <div className="flex items-start gap-3 text-sm text-[#374151]">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--store-primary)]" />
                      <div>
                        <p className="font-medium">{selectedEvent.location}</p>
                        {selectedEvent.locationDetails && (
                          <p className="mt-0.5 text-xs text-[#9CA3AF]">{selectedEvent.locationDetails}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── Right Column: Ticket Selector + Summary ── */}
                <div id="tickets" className="lg:sticky lg:top-[72px] lg:self-start">
                  <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5">
                    <h2 className="mb-1 text-lg font-bold">Get Tickets</h2>
                    <p className="mb-5 text-xs text-[#9CA3AF]">
                      {format(new Date(selectedEvent.startDate), "EEE, MMM d · ")}
                      {selectedEvent.startTime}
                    </p>

                    {/* Ticket rows */}
                    <div className="space-y-4">
                      {activeTickets.map((ticket) => {
                        const quantity = ticketQuantities[ticket.id] || 0;
                        const available = Math.max(ticket.quantity - ticket.sold, 0);
                        const limit = Math.min(ticket.orderLimitPerPerson, available);
                        const isSoldOut = available === 0;

                        return (
                          <div
                            key={ticket.id}
                            className={`rounded-xl border p-4 transition-colors ${
                              quantity > 0
                                ? "border-[var(--store-primary)] bg-[var(--store-accent)]"
                                : isSoldOut
                                  ? "border-[#F3F4F6] bg-[#FAFAFA] opacity-60"
                                  : "border-[#E8E8E8] bg-white"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                {ticket.imageUrl && (
                                  <div className="relative mb-3 h-24 w-full overflow-hidden rounded-lg bg-[#F3F4F6]">
                                    <Image src={ticket.imageUrl} alt={`${ticket.name} ticket artwork`} fill className="object-cover" sizes="(max-width: 768px) 100vw, 400px" />
                                  </div>
                                )}
                                <p className="text-sm font-semibold text-[#111827]">{ticket.name}</p>
                                <p className="mt-0.5 text-base font-bold text-[var(--store-primary)]">
                                  {ticket.type === "free" ? "Free" : formatStoreCurrency(ticket.price || 0)}
                                </p>
                                {ticket.originalPrice != null && ticket.originalPrice > Number(ticket.price || 0) && (
                                  <p className="mt-0.5 text-xs text-[#6B7280] line-through">{formatStoreCurrency(ticket.originalPrice)}</p>
                                )}
                                {isSoldOut && (
                                  <p className="mt-1 text-xs font-medium text-red-500">Sold out</p>
                                )}
                                {!isSoldOut && available <= 10 && (
                                  <p className="mt-1 text-xs text-orange-500">{available} left</p>
                                )}
                              </div>

                              {/* Quantity stepper */}
                              {!isSoldOut && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={quantity === 0}
                                    onClick={() => updateTicketQuantity(ticket.id, quantity - 1, limit)}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-sm font-bold text-[#374151] transition-colors hover:border-[var(--store-primary)] hover:text-[var(--store-primary)] disabled:opacity-30"
                                  >
                                    −
                                  </button>
                                  <span className="w-5 text-center text-sm font-semibold">{quantity}</span>
                                  <button
                                    type="button"
                                    disabled={quantity >= limit}
                                    onClick={() => updateTicketQuantity(ticket.id, quantity + 1, limit)}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-sm font-bold text-[#374151] transition-colors hover:border-[var(--store-primary)] hover:text-[var(--store-primary)] disabled:opacity-30"
                                  >
                                    +
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Order summary */}
                    {selectedTickets.length > 0 && (
                      <div className="mt-5 space-y-2 border-t border-[#F0F0F0] pt-4 text-sm">
                        {selectedTickets.map(({ ticket, quantity }) => (
                          <div key={ticket.id} className="flex justify-between text-[#6B7280]">
                            <span>{quantity}× {ticket.name}</span>
                            <span>
                              {ticket.type === "free"
                                ? "Free"
                                : formatStoreCurrency((ticket.price || 0) * quantity)}
                            </span>
                          </div>
                        ))}
                        <div className="flex justify-between border-t border-[#F0F0F0] pt-2 font-bold text-[#111827]">
                          <span>Ticket subtotal</span>
                          <span>
                            {ticketTotal === 0 ? "Free" : formatStoreCurrency(ticketTotal)}
                          </span>
                        </div>
                      </div>
                    )}

                    <Button
                      className="mt-5 h-11 w-full rounded-full bg-[var(--store-primary)] text-sm font-semibold hover:brightness-90 disabled:opacity-40"
                      disabled={totalTickets === 0}
                      onClick={() => setShowTicketCheckout(true)}
                    >
                      {totalTickets === 0 ? "Select tickets to continue" : `Continue · ${totalTickets} ticket${totalTickets > 1 ? "s" : ""}`}
                    </Button>
                    {totalTickets > 0 && <p className="mt-2 text-center text-[10px] text-[#9CA3AF]">Final fees and discounts are calculated at checkout.</p>}

                  </div>
                </div>
              </div>

              {/* ── Other Events ── */}
              {otherEvents.length > 0 && (
                <section className="mt-10">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-bold">Other Events</h2>
                    <Link href={`/storefront/${encodeURIComponent(storeId)}/events`} className="flex items-center gap-1 text-xs font-semibold text-[var(--store-primary)] hover:underline">
                      See all <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {otherEvents.slice(0, 3).map((event) => {
                      const eventLowest = event.tickets
                        .filter((t) => t.type !== "invite")
                        .reduce((min, t) => {
                          if (t.type === "free") return 0;
                          return Math.min(min, t.price || Infinity);
                        }, Infinity);
                      const eventFree = event.tickets.some((t) => t.type === "free");

                      return (
                        <button
                          key={event.id}
                          onClick={() => resetForEvent(event.id)}
                          className="group overflow-hidden rounded-2xl border border-[#E8E8E8] bg-white text-left transition-shadow hover:shadow-md"
                        >
                          <div className="relative aspect-[16/9] overflow-hidden bg-[#F3F4F6]">
                            {event.coverImage ? <Image
                              src={event.coverImage}
                              alt={event.name}
                              fill
                              className="object-cover transition-transform duration-500 group-hover:scale-105"
                              sizes="(max-width: 640px) 100vw, 33vw"
                            /> : <div className="h-full w-full" aria-label="No event cover image" />}
                          </div>
                          <div className="p-4">
                            <p className="line-clamp-2 text-sm font-semibold leading-snug text-[#111827]">
                              {event.name}
                            </p>
                            <div className="mt-2 flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                              <CalendarDays className="h-3 w-3 shrink-0" />
                              <span>{format(new Date(event.startDate), "EEE, MMM d")}</span>
                              <span>·</span>
                              <span>{event.startTime}</span>
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-[#9CA3AF]">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="line-clamp-1">{event.location}</span>
                            </div>
                            <p className="mt-3 text-sm font-bold text-[var(--store-primary)]">
                              {eventFree && eventLowest === 0
                                ? "Free"
                                : eventLowest !== Infinity
                                  ? `From ${formatStoreCurrency(eventLowest)}`
                                  : "Tickets available"}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

            </>
          )}
        </main>
      )}

      <Dialog open={showTicketCheckout} onOpenChange={(open) => { setShowTicketCheckout(open); if (!open) { setTicketPaymentStep(false); setPlacedTicketOrder(null); setTicketCheckoutError(""); } }}>
        <DialogOverlay className="backdrop-blur-xs" />
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl">Ticket checkout</DialogTitle>
            {!ticketPaymentStep && <p className="text-sm text-[#6B7280]">Enter the ticket holder&apos;s details.</p>}
          </DialogHeader>

          {placedTicketOrder ? <div className="space-y-4 py-2">
            <div className="flex items-start gap-3"><Ticket className="mt-1 h-6 w-6 shrink-0 text-[var(--store-primary)]" /><div><h3 className="text-lg font-semibold">Your order is confirmed</h3><p className="mt-1 text-sm text-[#6B7280]">Your ticket QR code and event details will be sent to {ticketCustomer.email}.</p></div></div>
            <p className="rounded-md bg-[#F7F7F7] p-3 text-xs text-[#6B7280]">Order reference: <span className="font-mono text-[#111827]">{placedTicketOrder.id}</span></p>
            <Button className="w-full bg-[var(--store-primary)]" onClick={() => { setShowTicketCheckout(false); setTicketPaymentStep(false); setPlacedTicketOrder(null); }}>Done</Button>
          </div> : ticketPaymentStep ? <div className="space-y-4 pt-2">
            <div className="rounded-xl border border-[#E8E8E8] bg-[#F7FFF9] p-4"><p className="text-sm font-semibold">{selectedEvent?.name}</p>{renderTicketPriceBreakdown()}</div>
            {!selectedTickets.every(({ ticket }) => ticket.type === "free") && <div><Label className="mb-2 block text-xs">Payment method</Label><div className="grid grid-cols-2 gap-2">{ticketPaymentMethods.map((method) => <Button key={method.id} type="button" variant="outline" aria-pressed={selectedPaymentMethod === method.id} className={`min-h-16 bg-white hover:bg-white ${selectedPaymentMethod === method.id ? "border-2 border-[#111827] text-[#111827] ring-1 ring-[#111827]" : "border-[#D1D5DB]"}`} onClick={() => setSelectedPaymentMethod(method.id)}>{method.id === "paystack" ? <span aria-hidden="true" className="[&>svg]:h-8 [&>svg]:w-auto"><PaystackLogo /></span> : "SeerBit"}</Button>)}</div>{ticketPaymentMethods.length === 0 && <p className="mt-2 text-xs text-amber-700">No online payment method is available for this store. Contact the store before proceeding.</p>}</div>}
            {ticketCheckoutError && <p role="alert" className="text-sm text-red-600">{ticketCheckoutError}</p>}
            <Button className="w-full bg-[var(--store-primary)]" disabled={ticketCheckoutBusy || !ticketQuote || (!selectedTickets.every(({ ticket }) => ticket.type === "free") && !selectedPaymentMethod)} onClick={createTicketOrder}>{ticketCheckoutBusy ? "Creating order..." : !ticketQuote ? "Confirming total..." : selectedTickets.every(({ ticket }) => ticket.type === "free") ? "Place order" : "Continue to payment"}</Button>
            <Button variant="ghost" className="w-full" disabled={ticketCheckoutBusy} onClick={() => setTicketPaymentStep(false)}>Back to details</Button>
          </div> : <form
            className="space-y-4 pt-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!ticketCustomerIsComplete || !totalTickets) return;
              setTicketCheckoutError("");
              setTicketPaymentStep(true);
            }}
          >
            <div className="rounded-xl border border-[#E8E8E8] bg-[#F7FFF9] p-4">
              <p className="text-sm font-semibold">{selectedEvent?.name}</p>
              {renderTicketPriceBreakdown()}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="mb-1 block text-xs">First name *</Label>
                <Input value={ticketCustomer.firstName} onChange={(event) => setTicketCustomer((current) => ({ ...current, firstName: event.target.value }))} placeholder="First name" />
              </div>
              <div>
                <Label className="mb-1 block text-xs">Last name *</Label>
                <Input value={ticketCustomer.lastName} onChange={(event) => setTicketCustomer((current) => ({ ...current, lastName: event.target.value }))} placeholder="Last name" />
              </div>
            </div>
            <div>
              <Label className="mb-1 block text-xs">Email *</Label>
              <Input type="email" value={ticketCustomer.email} onChange={(event) => setTicketCustomer((current) => ({ ...current, email: event.target.value }))} placeholder="you@example.com" />
            </div>
            <div>
              <Label className="mb-1 block text-xs">WhatsApp number *</Label>
              <Input type="tel" value={ticketCustomer.whatsapp} onChange={(event) => setTicketCustomer((current) => ({ ...current, whatsapp: event.target.value }))} placeholder="+234 801 234 5678" />
            </div>
            <Button type="submit" className="h-11 w-full rounded-full bg-[var(--store-primary)] text-sm font-semibold hover:brightness-90" disabled={!ticketCustomerIsComplete}>
              Review order
            </Button>
          </form>}
        </DialogContent>
      </Dialog>

      <StorefrontFooter storeDetails={storeDetails} logoUrl={logoUrl} />
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function Page() {
  const params = useParams();
  const storeId = params.storeId as string;

  useEffect(() => {
    if (!storeId) return;
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source")?.toLowerCase();
    if (utmSource === "swiftree_linkinbio" || utmSource === "linkinbio") {
      sessionStorage.setItem(`sales_source_${storeId}`, "linkinbio");
    }
  }, [storeId]);

  const [searchQuery, setSearchQuery] = useState("");
  const [showCart, setShowCart] = useState(false);
  const [storeDetails, setStoreDetails] = useState<StoreDetails | null>(null);
  const [storeReviews, setStoreReviews] = useState<StoreReview[]>([]);
  const [listings, setListings] = useState<totalListings>(0);
  const [ratings, setRatings] = useState<ratings>(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [branchRevision, setBranchRevision] = useState(0);
  const [ticketEvents, setTicketEvents] = useState<Event[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vendorId, setVendorId] = useState<string | undefined>(undefined);

  const { hasActiveSubscription, isLoading: isCheckingSubscription } = useSubscriptionCheck(vendorId);
  const { hasAvailability, isOpen, nextOpening } = useStoreAvailability(storeDetails?.availability);
  const showAvailabilityModal =
    storeDetails?.is_manually_closed === true ||
    (!isCheckingSubscription && hasActiveSubscription && hasAvailability && !isOpen);

  const { addToCart } = useCart();
  const isMockRetailStore = isMockRetailStorefront(storeId) && DEMO_DATA_ENABLED;
  const isMockFoodStore = isMockFoodStorefront(storeId) && DEMO_DATA_ENABLED;
  const isMockEventStore = isMockEventStorefront(storeId) && DEMO_DATA_ENABLED;
  const isMockStore = isMockRetailStore || isMockFoodStore || isMockEventStore;

  useEffect(() => {
    const handleBranchChange = ((event: globalThis.Event) => {
      const detail = (event as globalThis.CustomEvent<{ storeId?: string }>).detail;
      if (detail?.storeId === storeId) setBranchRevision((revision) => revision + 1);
    }) as EventListener;
    window.addEventListener("swiftree:branch-changed", handleBranchChange);
    return () => window.removeEventListener("swiftree:branch-changed", handleBranchChange);
  }, [storeId]);

  useEffect(() => {
    if (!storeDetails) return;
    const colors = storeDetails.metadata?.brand_color;
    const root = document.documentElement;
    root.style.setProperty("--store-primary", colors?.primary || "#005B14");
    root.style.setProperty("--store-secondary", colors?.secondary || "#4FCA6A");
    root.style.setProperty("--store-accent", colors?.accent || "#E8F5E9");
  }, [storeDetails]);

  useEffect(() => {
    const fetchStoreData = async () => {
      if (!storeId) return;
      setIsLoading(true);
      setError(null);
      try {
        if (isMockStore) {
          const details = isMockFoodStore ? mockFoodStoreDetails : isMockEventStore ? mockEventStoreDetails : mockRetailStoreDetails;
          const branch = previewBranches.find(branch => branch.id === selectedBranch(storeId))
            || previewBranches.find(branch => branch.isDefault)
            || previewBranches[0];
          const mockDetails = { ...details, id: storeId, metadata: { ...details.metadata, address: branch.address, city: branch.name } } as StoreDetails;
          setStoreCurrency(storeId, mockDetails.metadata);
          setStoreDetails(mockDetails);
          setStoreReviews(mockStoreReviews);
          setListings(isMockFoodStore ? mockStorefrontFoodItems.length : isMockEventStore ? getPublishedEvents().length : mockRetailProducts.length);
          setRatings(4.8);
          setVendorId(details.vendor_id);
          document.cookie = `vendor_id=${details.vendor_id}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
          document.cookie = `vendor_email=${encodeURIComponent("demo@swiftree.app")}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
          document.cookie = `storefront_store_id=${storeId}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
          return;
        }

        const response = await fetch(`/api/stores/${storeId}`);
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "Failed to fetch store details");
        }
        const result = await response.json();
        if (result.status === "success" && result.data) {
          const details = result.data.storeDetails as StoreDetails;
          setStoreCurrency(storeId, details.metadata);
          setStoreDetails(details);
          setStoreReviews(result.data.reviews.items || []);
          setListings(result.data.total_listings || 0);
          setRatings(result.data.ratings || 0);
          const vid = result.data.storeDetails.vendor_id;
          const vemail = result.data.storeDetails.vendor_email;
          if (vid) {
            document.cookie = `vendor_id=${vid}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
            setVendorId(vid);
          }
          if (vemail) {
            document.cookie = `vendor_email=${encodeURIComponent(vemail)}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
          }
          if (storeId) {
            document.cookie = `storefront_store_id=${storeId}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
          }
        } else {
          throw new Error(result.message || "Failed to load store details");
        }
      } catch (err) {
        console.error("Error fetching store:", err);
        setError(err instanceof Error ? err.message : "Store not found or unavailable");
      } finally {
        setIsLoading(false);
      }
    };
    fetchStoreData();
  }, [isMockFoodStore, isMockEventStore, isMockStore, storeId]);

  useEffect(() => {
    if (!storeId || !isTicketBusinessType(storeDetails?.metadata?.v2?.business_type || storeDetails?.business_type)) return;
    if (isMockEventStore) {
      setTicketEvents(getPublishedEvents());
      setListings(getPublishedEvents().length);
      setIsLoadingEvents(false);
      setEventsError(null);
      return;
    }
    let cancelled = false;
    const loadEvents = async () => {
      setIsLoadingEvents(true);
      setEventsError(null);
      try {
        const response = await fetch(`/api/tickets/stores/${encodeURIComponent(storeId)}/events`, { cache: "no-store" });
        const result = await response.json() as { status?: string; message?: string; data?: unknown };
        if (!response.ok || result.status !== "success" || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unable to load published events");
        }
        const mapped = (result.data as ApiPublicTicketEvent[]).map(mapPublicTicketEvent);
        if (!cancelled) {
          setTicketEvents(mapped);
          setListings(mapped.length);
        }
      } catch (error) {
        if (!cancelled) {
          setTicketEvents([]);
          setEventsError(error instanceof Error ? error.message : "Unable to load published events");
        }
      } finally {
        if (!cancelled) setIsLoadingEvents(false);
      }
    };
    void loadEvents();
    return () => { cancelled = true; };
  }, [storeId, storeDetails?.business_type, storeDetails?.metadata?.v2?.business_type, isMockEventStore]);

  useEffect(() => {
    const businessType = storeDetails?.metadata?.v2?.business_type || storeDetails?.business_type;
    if (!storeId || isFoodBusinessType(businessType) || isTicketBusinessType(businessType)) {
      return;
    }
    const fetchProducts = async () => {
      setIsLoadingProducts(true);
      setProducts([]);
      try {
        if (isMockRetailStore) {
          setProducts(retailBranchProducts(selectedBranch(storeId)).map((p) => ({ ...p, store_id: storeId })));
          return;
        }
        const queryParams = new URLSearchParams({
          page: "1", pageSize: "50", status: "", sort: "created_at", dir: "desc",
        });
        const branchSelection = currentBranchSelection(storeId);
        if (branchSelection && branchSelection !== "all") queryParams.set("branch_id", branchSelection);
        const response = await fetch(`/api/stores/${storeId}/products?${queryParams.toString()}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Failed to fetch products");
        const result = await response.json();
        if (result.status !== "success") throw new Error(result.message || "Failed to fetch products");
        const items = Array.isArray(result.data?.items) ? result.data.items : [];
        setProducts(items.filter((product: Product & { branch_available?: boolean }) => product.branch_available !== false));
      } catch (err) {
        console.error("Error fetching products:", err);
        setProducts([]);
      } finally {
        setIsLoadingProducts(false);
      }
    };
    fetchProducts();
  }, [isMockRetailStore, storeId, branchRevision, storeDetails?.business_type, storeDetails?.metadata?.v2?.business_type]);

  useEffect(() => {
    const businessType = storeDetails?.metadata?.v2?.business_type || storeDetails?.business_type;
    if (!storeId || !isFoodBusinessType(businessType)) return;
    const fetchFoodItems = async () => {
      setIsLoadingProducts(true);
      setFoodItems([]);
      try {
        if (isMockFoodStore) {
          setFoodItems(foodBranchProducts(selectedBranch(storeId)).map((item) => ({ ...item, storeId })));
          return;
        }
        const branchSelection = currentBranchSelection(storeId);
        const branchQuery = branchSelection && branchSelection !== "all" ? `?branch_id=${encodeURIComponent(branchSelection)}` : "";
        const response = await fetch(`/api/stores/${storeId}/food${branchQuery}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Failed to fetch food items");
        const result = await response.json();
        if (result.status !== "success") throw new Error(result.message || "Failed to fetch food items");
        const items = Array.isArray(result.data) ? result.data : [];
        setFoodItems(items.filter((item: FoodItem & { branch_available?: boolean }) => item.branch_available !== false));
      } catch (err) {
        console.error("Error fetching food items:", err);
        setFoodItems([]);
      } finally {
        setIsLoadingProducts(false);
      }
    };
    fetchFoodItems();
  }, [isMockFoodStore, storeId, branchRevision, storeDetails?.business_type, storeDetails?.metadata?.v2?.business_type]);

  const filteredProducts = products.filter((p) =>
    p.product_name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const handleAddToCart = (e: React.MouseEvent, product: Product) => {
    e.preventDefault();
    e.stopPropagation();
    let hasVariants = false;
    try {
      const v = typeof product.variants === "string" ? JSON.parse(product.variants) : product.variants;
      hasVariants = Array.isArray(v) && v.length > 0;
    } catch {
      hasVariants = false;
    }
    if (hasVariants) {
      window.location.href = `/storefront/${storeId}/product/${product.id}`;
      return;
    }
    addToCart({
      id: product.id,
      name: product.product_name,
      price: product.product_price,
      image: product.product_images[0] || Banner,
      description: product.product_description,
    }, 1);
  };

  const toggleCart = () => {
    setShowCart(!showCart);
    if (!showCart && window.innerWidth < 768) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const logoUrl = storeDetails?.logo ? getImageUrl(storeDetails.logo) : null;
  const bannerUrl =
    storeDetails?.banner && (storeDetails.banner_style || storeDetails.metadata?.storefront_banner_style) !== "carousel"
      ? getImageUrl(storeDetails.banner)
      : null;

  const getWhatsAppUrl = (phoneNumber: string): string => {
    const clean = phoneNumber.replace(/\D/g, "");
    let formatted = clean;
    if (formatted.startsWith("0")) formatted = "234" + formatted.substring(1);
    if (!formatted.startsWith("234") && !formatted.startsWith("+")) formatted = "234" + formatted;
    return `https://wa.me/${formatted}`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[var(--store-primary)] mx-auto mb-4" />
          <p className="text-sm text-[#6B7280]">Loading store...</p>
        </div>
      </div>
    );
  }

  if (error || !storeDetails) {
    return (
      <div className="flex items-center justify-center h-screen bg-white">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4 text-red-600">Store Not Found</h2>
          <p className="text-[#6B7280] mb-6">{error || "The store you are looking for does not exist."}</p>
          <Link href="/"><Button className="bg-[var(--store-primary)] hover:brightness-90">Go Home</Button></Link>
        </div>
      </div>
    );
  }

  const sharedProps: V2TemplateProps = {
    storeId,
    storeDetails,
    storeReviews,
    listings,
    ratings,
    searchQuery,
    setSearchQuery,
    toggleCart,
    showCart,
    logoUrl,
    bannerUrl,
    getWhatsAppUrl,
  };

  if (isTicketBusinessType(storeDetails.metadata?.v2?.business_type || storeDetails.business_type)) {
    return (
      <>
        <V2EventStorefront {...sharedProps} events={ticketEvents} isLoadingEvents={isLoadingEvents} eventsError={eventsError} />
        <AvailabilityModal isOpen={showAvailabilityModal} storeName={storeDetails.store_name} nextOpening={nextOpening} isManuallyClosed={storeDetails.is_manually_closed} />
      </>
    );
  }

  if (isFoodBusinessType(storeDetails.metadata?.v2?.business_type || storeDetails.business_type)) {
    return (
      <>
        <V2FoodStorefront {...sharedProps} foodItems={foodItems} isLoadingProducts={isLoadingProducts} />
        <AvailabilityModal isOpen={showAvailabilityModal} storeName={storeDetails.store_name} nextOpening={nextOpening} isManuallyClosed={storeDetails.is_manually_closed} />
      </>
    );
  }

  return (
    <>
      <V2RetailStorefront
        {...sharedProps}
        filteredProducts={filteredProducts}
        allProducts={products}
        isLoadingProducts={isLoadingProducts}
        handleAddToCart={handleAddToCart}
      />
      <AvailabilityModal isOpen={showAvailabilityModal} storeName={storeDetails.store_name} nextOpening={nextOpening} isManuallyClosed={storeDetails.is_manually_closed} />
    </>
  );
}

export default Page;
