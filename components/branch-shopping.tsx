"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { branchKey, previewBranches, supportsBranches, isTicketOrEventBusinessType } from "@/lib/branch-preview";
import { isMockEventStorefront } from "@/lib/storefront-mock";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function BranchShopping({ children }: { children: React.ReactNode }) {
  const { storeId } = useParams<{ storeId: string }>();
  const router = useRouter();
  const isDemoStore = supportsBranches(storeId);
  const { clearCart, cart, hydrated } = useCart();
  const [ready, setReady] = useState(false);
  const [branches, setBranches] = useState<Array<{ id: string; name: string; address: string; is_default_online?: boolean }>>([]);
  const [branch, setBranch] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    const initialize = async () => {
      try {
        if (isMockEventStorefront(storeId)) {
          setBranches([]);
          setBranch("");
          setError("");
          setReady(true);
          return;
        }

        let businessType = "";
        if (!isDemoStore) {
          try {
            const storeResponse = await fetch(`/api/stores/${encodeURIComponent(storeId)}`, { cache: "no-store" });
            if (storeResponse.ok) {
              const storeResult = await storeResponse.json();
              const details = storeResult?.data?.storeDetails;
              businessType = details?.metadata?.v2?.business_type || details?.business_type || "";
            }
          } catch {
            // Fall through to the normal branch fetch below.
          }
        }

        if (isTicketOrEventBusinessType(businessType)) {
          setBranches([]);
          setBranch("");
          setError("");
          setReady(true);
          return;
        }

        const options: Array<{ id: string; name: string; address: string; is_default_online?: boolean }> = isDemoStore
          ? previewBranches.map(option => ({ ...option, is_default_online: option.isDefault }))
          : await fetch(`/api/stores/${encodeURIComponent(storeId)}/branches`, { cache: "no-store" })
              .then(async response => {
                const result = await response.json();
                if (!response.ok || result.status !== "success") {
                  throw new Error(result.message || "Unable to load branches");
                }
                if (!Array.isArray(result.data)) {
                  throw new Error("The store returned an invalid branch list");
                }
                return result.data;
              });
        if (cancelled) return;
        setBranches(options);
        localStorage.setItem("swiftree:active-store-id", storeId);
        if (!options.length) {
          localStorage.removeItem(branchKey(storeId));
          setReady(true);
          return;
        }
        const remembered = localStorage.getItem(branchKey(storeId));
        const requested = new URLSearchParams(window.location.search).get("branch");
        const includes = (id: string | null): id is string => Boolean(id && options.some(option => option.id === id));
        const fallback = options.find(option => option.is_default_online)?.id || options[0].id;
        const supportsAllLocations = options.length > 1;
        const isSelection = (id: string | null): id is string => id === "all" && supportsAllLocations || includes(id);
        const defaultSelection = supportsAllLocations ? "all" : fallback;
        const current = isSelection(remembered) ? remembered : defaultSelection;
        const target = isSelection(requested) ? requested : isSelection(remembered) ? remembered : defaultSelection;
        const chosen = cart.length > 0 ? current : target;
        localStorage.setItem(branchKey(storeId), chosen);
        setBranch(chosen);
        setError("");
        setReady(true);
        if (cart.length > 0 && isSelection(requested) && requested !== current) setPending(requested);
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load branch selection");
          setReady(true);
        }
      }
    };
    void initialize();
    return () => { cancelled = true; };
  }, [storeId, isDemoStore, hydrated, cart.length]);
  const switchBranch = (next: string) => {
    try {
      localStorage.setItem(branchKey(storeId), next);
      clearCart();
      // Clear both supported cart keys so branch switches from custom-domain roots
      // cannot rehydrate the previous branch's cart on the destination route.
      localStorage.removeItem("swiftree_cart_" + storeId);
      if (!window.location.pathname.match(/\/storefront\/[^/]+/)) {
        localStorage.removeItem("swiftree_cart");
      }
      sessionStorage.removeItem("checkout_draft_" + storeId);
      // Discard branch-specific product snapshots and delivery/coupon state on navigation.
      Object.keys(sessionStorage).filter(key => key.startsWith("storefront_product_" + storeId + "_") || key === "storefront_products_" + storeId).forEach(key => sessionStorage.removeItem(key));
      const url = new URL("/storefront/" + encodeURIComponent(storeId), window.location.origin);
      url.searchParams.set("branch", next);
      setBranch(next);
      window.dispatchEvent(new CustomEvent("swiftree:branch-changed", { detail: { storeId, branchId: next } }));
      router.replace(url.pathname + url.search, { scroll: false });
    } catch { setError("Unable to switch branch. Please try again."); }
  };
  if (!ready) return <div className="p-6"><div className="h-16 animate-pulse bg-gray-100" aria-label="Loading branch" /></div>;
  if (error && !isDemoStore) {
    return (
      <>
        <div className="border-b bg-amber-50 px-4 py-2 text-center text-xs text-amber-800" role="alert">
          Branch information is temporarily unavailable. Showing store-level content.
        </div>
        {children}
      </>
    );
  }
  if (!branches.length) return <>{children}</>;
  return <>
    <div className="border-b bg-white px-4 py-3 text-[#111827]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 text-sm">
        <MapPin className="h-4 w-4 shrink-0 text-[#005B14]" />
        <label htmlFor="shopping-branch">Shopping from</label>
        <select id="shopping-branch" value={branch} className="min-w-0 max-w-full cursor-pointer rounded-md border bg-white px-3 py-2 text-base"
          onChange={event => {
            const next = event.target.value;
            const validNext = next === "all" ? branches.length > 1 : branches.some(option => option.id === next);
            if (!validNext || next === branch) return;
            try {
              if (!hydrated) return;
              if (cart.length) setPending(next); else switchBranch(next);
            } catch { setError("Unable to read your cart. Reload before switching branches."); }
          }}>
          {branches.length > 1 && <option value="all">All locations</option>}
          {branches.map(option => <option key={option.id} value={option.id}>{option.name} · {option.address}</option>)}
        </select>
        {branches.length > 1 && <span className="basis-full pl-6 text-xs text-gray-600">{branch === "all" ? "Showing products available across your locations. Select a branch to see its exact prices and add items to your cart." : "Showing products, prices, and availability for this branch."}</span>}
        {error && <p role="alert" className="text-red-600">{error}</p>}
      </div>
    </div>
    {children}
    <Dialog open={!!pending} onOpenChange={open => { if (!open) setPending(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Switch branch?</DialogTitle></DialogHeader>
        <p className="text-sm text-gray-600">Your cart contains items from {branch === "all" ? "All locations" : branches.find(item => item.id === branch)?.name}. Switching to {pending === "all" ? "All locations" : branches.find(item => item.id === pending)?.name} will clear your cart because prices and availability may differ.</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setPending(null)}>Keep current branch</Button>
          <Button className="bg-[#005B14] text-white" onClick={() => { if (pending) switchBranch(pending); }}>Clear cart and switch</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
