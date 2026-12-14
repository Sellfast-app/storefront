// app/storefront/[storeId]/food/[foodId]/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import Banner from "@/public/Banner.png";
import Logo from "@/components/svgIcons/Logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import SearchIcon from "@/components/svgIcons/SearchIcon";
import FilterIcon from "@/components/svgIcons/FilterIcon";
import CartButton from "@/components/CartButton";
import CartView from "@/components/CartView";
import { useCart } from "@/context/CartContext";
import { PlusIcon, Clock, Flame, Leaf, ChevronLeft, ChevronRight, CreditCard, MessageCircle, Truck } from "lucide-react";
import MinusIcon from "@/components/svgIcons/MinusIcon";
import { AddOnGroup, AddOnOption, BundleConfig, FoodItem, Portion } from "@/lib/mockdata";
import { getFoodCardPrice } from "@/lib/foodPricing";
import { Skeleton } from "@/components/ui/skeleton";
import { formatStoreCurrency } from "@/lib/currency";
import { currentBranchSelection } from "@/lib/branch-preview";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SelectedAddOns {
  [groupUid: string]: SelectedAddOnOption[];
}

interface SelectedAddOnOption extends AddOnOption {
  quantity: number;
}

// ─── Image Carousel ───────────────────────────────────────────────────────────

function ImageCarousel({ images, name }: { images: string[]; name: string }) {
  const [current, setCurrent] = useState(0);

  return (
    <div className="relative w-full h-80 md:h-96 rounded-2xl overflow-hidden group">
      <Image
        src={images[current] || Banner}
        alt={name}
        fill
        className="object-cover transition-transform duration-500 group-hover:scale-105"
        priority
        sizes="(max-width: 768px) 100vw, 50vw"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />

      {images.length > 1 && (
        <>
          <button
            onClick={() => setCurrent((c) => (c - 1 + images.length) % images.length)}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronLeft className="w-4 h-4 text-gray-700" />
          </button>
          <button
            onClick={() => setCurrent((c) => (c + 1) % images.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronRight className="w-4 h-4 text-gray-700" />
          </button>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {images.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className={`w-2 h-2 rounded-full transition-all ${i === current ? "bg-white scale-125" : "bg-white/50"}`}
              />
            ))}
          </div>
        </>
      )}

      {/* Thumbnail strip */}
      {images.length > 1 && (
        <div className="absolute bottom-0 left-0 right-0 p-3 flex gap-2 justify-center">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`relative w-12 h-12 rounded-lg overflow-hidden border-2 transition-all flex-shrink-0 ${
                i === current ? "border-[#4FCA6A]" : "border-white/50"
              }`}
            >
              <Image src={img || Banner} alt="" fill className="object-cover" sizes="48px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Label Icons ──────────────────────────────────────────────────────────────

const LABEL_ICONS: Record<string, React.ReactNode> = {
  Spicy: <Flame className="w-3 h-3 text-red-500" />,
  Vegetarian: <Leaf className="w-3 h-3 text-green-500" />,
  "Gluten-Free": <span className="text-[10px] font-bold text-amber-600">GF</span>,
  Halal: <span className="text-[10px] font-bold text-teal-600">H</span>,
  "Dairy-Free": <span className="text-[10px] font-bold text-blue-500">DF</span>,
  "Contains Nuts": <span className="text-[10px] font-bold text-orange-500">N</span>,
};

// ─── Main Page ────────────────────────────────────────────────────────────────

function Page() {
  const params = useParams();
  const storeId = params.storeId as string;
  const foodId = params.foodId as string;

  const { addToCart, cart } = useCart();

  const [searchQuery, setSearchQuery] = useState("");
  const [showCart, setShowCart] = useState(false);
  const [food, setFood] = useState<FoodItem | null>(null);
  const [relatedItems, setRelatedItems] = useState<FoodItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Selection state ──────────────────────────────────────────────────────
  const [selectedPortion, setSelectedPortion] = useState<Portion | null>(null);
  const [selectedServingType, setSelectedServingType] = useState("");
  const [selectedBundle, setSelectedBundle] = useState<BundleConfig | null>(null);
  const [selectedAddOns, setSelectedAddOns] = useState<SelectedAddOns>({});
  const [quantity, setQuantity] = useState(1);

  // ── Fetch food item ──────────────────────────────────────────────────────
  useEffect(() => {
    const fetchFood = async () => {
      if (!storeId || !foodId) return;
      setIsLoading(true);
      setError(null);
      try {
        const branchId = currentBranchSelection(storeId);
        const branchQuery = branchId && branchId !== "all" ? `?branch_id=${encodeURIComponent(branchId)}` : "";
        const response = await fetch(`/api/stores/${encodeURIComponent(storeId)}/food/${encodeURIComponent(foodId)}${branchQuery}`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Failed to fetch food item");
        const result = await response.json();
        if (result.status === "success" && result.data) {
          setFood(result.data);
          if (result.data.type === "Bundle") setSelectedBundle(result.data.bundleConfig?.[0] || null);
          // Auto-select first portion for Simple items
          if (result.data.type === "Simple" && result.data.portion?.length > 0) {
            setSelectedPortion(result.data.portion.find((portion: Portion) => (portion.branch_stock ?? portion.stockQuantity) == null || Number(portion.branch_stock ?? portion.stockQuantity) > 0) || result.data.portion[0]);
          }
          if (result.data.type === "Customizable") {
            const firstServingType =
              result.data.servingTypePricing?.find((entry: { stockQuantity?: number | null; branch_stock?: number | null }) => (entry.branch_stock ?? entry.stockQuantity) == null || Number(entry.branch_stock ?? entry.stockQuantity) > 0)?.servingType ||
              result.data.servingTypePricing?.[0]?.servingType ||
              result.data.servingType?.[0] ||
              "";
            setSelectedServingType(firstServingType);
          }
        } else {
          throw new Error("Food item not found");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Food item not found");
      } finally {
        setIsLoading(false);
      }
    };
    fetchFood();
  }, [storeId, foodId]);

  // ── Fetch related food items ─────────────────────────────────────────────
  useEffect(() => {
    const fetchRelated = async () => {
      if (!storeId) return;
      try {
        const branchId = currentBranchSelection(storeId);
        const branchQuery = branchId && branchId !== "all" ? `?branch_id=${encodeURIComponent(branchId)}` : "";
        const response = await fetch(`/api/stores/${encodeURIComponent(storeId)}/food${branchQuery}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const result = await response.json();
        if (result.status === "success" && Array.isArray(result.data)) {
          setRelatedItems(
            result.data
              .filter((item: FoodItem) => item.uid !== foodId)
              .slice(0, 6)
          );
        }
      } catch (err) {
        console.error("Error fetching related food items:", err);
      }
    };
    fetchRelated();
  }, [storeId, foodId]);

  // ── Add-on handlers ──────────────────────────────────────────────────────

  const handleAddOnToggle = (group: AddOnGroup, option: AddOnOption) => {
    setSelectedAddOns((prev) => {
      const current = prev[group.uid] || [];
      if (group.selection === "single") {
        const isSelected = current.some((o) => o.uid === option.uid);
        if (isSelected) {
          return { ...prev, [group.uid]: [] };
        }
        return { ...prev, [group.uid]: [{ ...option, quantity: 1 }] };
      } else {
        const isSelected = current.some((o) => o.uid === option.uid);

        if (isSelected) {
          return { ...prev, [group.uid]: current.filter((o) => o.uid !== option.uid) };
        }

        return { ...prev, [group.uid]: [...current, { ...option, quantity: 1 }] };
      }
    });
  };

  const isAddOnSelected = (groupUid: string, optionUid: string) =>
    (selectedAddOns[groupUid] || []).some((o) => o.uid === optionUid);

  const getAddOnQuantity = (groupUid: string, optionUid: string) =>
    (selectedAddOns[groupUid] || []).find((o) => o.uid === optionUid)?.quantity || 0;

  const updateAddOnQuantity = (groupUid: string, optionUid: string, change: number) => {
    setSelectedAddOns((prev) => {
      const current = prev[groupUid] || [];
      const next = current
        .map((option) =>
          option.uid === optionUid
            ? { ...option, quantity: option.quantity + change }
            : option
        )
        .filter((option) => option.quantity > 0);

      return { ...prev, [groupUid]: next };
    });
  };

  // ── Price calculation ────────────────────────────────────────────────────

  const basePrice = (() => {
    if (!food) return 0;
    if (food.type === "Simple") return selectedPortion?.price || 0;
    if (food.type === "Customizable") {
      const servingTypePrice = food.servingTypePricing?.find(
        (entry) => entry.servingType === selectedServingType
      )?.price || 0;
      const addOnTotal = Object.values(selectedAddOns)
        .flat()
        .reduce((sum, o) => sum + (o.price * o.quantity), 0);
      return servingTypePrice + addOnTotal;
    }
    if (food.type === "Bundle") {
      const bundleTotal = selectedBundle?.price || 0;
      const addOnTotal = Object.values(selectedAddOns)
        .flat()
        .reduce((sum, o) => sum + (o.price * o.quantity), 0);
      return bundleTotal + addOnTotal;
    }
    return 0;
  })();

  const totalPrice = basePrice * quantity;
  const selectedOptionStock = !food ? undefined : food.type === "Simple"
    ? selectedPortion?.branch_stock ?? selectedPortion?.stockQuantity
    : food.type === "Customizable"
      ? (() => { const option = food.servingTypePricing?.find((entry) => entry.servingType === selectedServingType); return option?.branch_stock ?? option?.stockQuantity; })()
      : selectedBundle?.branch_stock ?? selectedBundle?.stockQuantity;
  const bundleMaxQuantity =
    selectedOptionStock != null
      ? Math.max(0, Number(selectedOptionStock))
      : null;

  // ── Validation ───────────────────────────────────────────────────────────

  const isReadyToAdd = (() => {
    if (!food) return false;
    if (food.status === "Out of Stock" || (selectedOptionStock != null && Number(selectedOptionStock) <= 0)) return false;
    if (food.type === "Simple") return !!selectedPortion;
    if (food.type === "Customizable") {
      if (!selectedServingType) return false;
      return food.addOnGroup
        .filter((g) => g.isRequired)
        .every((g) => (selectedAddOns[g.uid] || []).length > 0);
    }
    return food.bundleConfig.length > 0 && !!selectedBundle;
  })();

  // ── Cart ─────────────────────────────────────────────────────────────────

  const getCartId = () => {
    if (!food) return "";
    if (food.type === "Simple" && selectedPortion) {
      return `${food.uid}-${selectedPortion.uid}`;
    }
    if (food.type === "Customizable") {
      const addOnKey = Object.values(selectedAddOns)
        .flat()
        .map((o) => `${o.uid}:${o.quantity}`)
        .sort()
        .join("-");
      return `${food.uid}-${selectedServingType}-${addOnKey}`;
    }
    if (food.type === "Bundle") {
      const addOnKey = Object.values(selectedAddOns)
        .flat()
        .map((o) => `${o.uid}:${o.quantity}`)
        .sort()
        .join("-");
      return `${food.uid}-${selectedBundle?.uid || ""}-${addOnKey}`;
    }
    return food.uid;
  };

  const currentCartQty = (() => {
    const id = getCartId();
    const item = cart.find((c) => c.id === id);
    return item?.quantity || 0;
  })();
  const remainingBundleQuantity =
    bundleMaxQuantity === null
      ? null
      : Math.max(0, bundleMaxQuantity - currentCartQty);

  const handleAddToCart = () => {
    if (!food || !isReadyToAdd) return;

    const quantityToAdd = remainingBundleQuantity === null ? quantity : Math.min(quantity, remainingBundleQuantity);

    if (quantityToAdd <= 0) return;

    const addOnNames = Object.values(selectedAddOns)
      .flat()
      .map((o) => o.quantity > 1 ? `${o.name} x${o.quantity}` : o.name)
      .join(", ");

    const itemName = food.type === "Simple" && selectedPortion
      ? `${food.name} (${selectedPortion.name})`
      : food.type === "Customizable" && selectedServingType && addOnNames
      ? `${food.name} (${selectedServingType}) + ${addOnNames}`
      : food.type === "Customizable" && selectedServingType
      ? `${food.name} (${selectedServingType})`
      : food.type === "Bundle" && selectedBundle
      ? `${food.name} (${selectedBundle.name})${addOnNames ? ` + ${addOnNames}` : ""}`
      : addOnNames
      ? `${food.name} + ${addOnNames}`
      : food.name;

    // Build foodSelection so checkout knows how to shape the order payload
    const foodSelection: import("@/context/CartContext").FoodSelection = {
      type: food.type,
      productUid: food.uid,
      ...(food.type === "Simple" && selectedPortion && {
        portion: [{ uid: selectedPortion.uid, quantity: 1 }],
      }),
      ...(food.type === "Customizable" && {
        servingType: selectedServingType,
        addOnGroup: Object.entries(selectedAddOns)
          .filter(([, options]) => options.length > 0)
          .map(([groupUid, options]) => ({
            uid: groupUid,
            addOnGroupOption: options.map((o) => ({ uid: o.uid, quantity: o.quantity })),
          })),
      }),
      ...(food.type === "Bundle" && selectedBundle && {
        bundleConfig: { uid: selectedBundle.uid, name: selectedBundle.name, quantity: 1 },
        addOnGroup: Object.entries(selectedAddOns)
          .filter(([, options]) => options.length > 0)
          .map(([groupUid, options]) => ({
            uid: groupUid,
            addOnGroupOption: options.map((o) => ({ uid: o.uid, quantity: o.quantity })),
          })),
      }),
    };

    addToCart(
      {
        id: getCartId(),
        name: itemName,
        price: basePrice,
        image: food.product_images[0] || Banner,
        description: food.description,
        ...(bundleMaxQuantity !== null && { maxQuantity: bundleMaxQuantity }),
        foodSelection,
      },
      quantityToAdd
    );
  };

  const toggleCart = () => {
    setShowCart(!showCart);
    if (!showCart && window.innerWidth < 768) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // ── Loading / Error ──────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FCFCFC] px-4 py-6 md:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-4">
            <Skeleton className="aspect-square w-full rounded-2xl" />
            <div className="grid grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="aspect-square rounded-xl" />
              ))}
            </div>
          </div>
          <div className="space-y-5">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !food) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Item Not Found</h2>
          <p className="text-gray-600 mb-6">{error || "The food item you are looking for does not exist."}</p>
          <Link href={`/storefront/${storeId}`}>
            <Button>Back to Store</Button>
          </Link>
        </div>
      </div>
    );
  }

  const isUnavailable = food.status === "Out of Stock" || (selectedOptionStock != null && Number(selectedOptionStock) <= 0);

  return (
    <div className="flex flex-col bg-[#FCFCFC]">
      {/* Mobile Header */}
      <div className="md:hidden p-4 sticky top-0 bg-white dark:bg-background z-10">
        <div className="flex items-center justify-between">
          <Link href={`/storefront/${storeId}`}><Logo /></Link>
          <div className="flex gap-2">
            <div className="relative flex items-center">
              <Input
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-8 py-2 text-xs dark:bg-background rounded-lg border-[#F5F5F5] dark:border-[#1F1F1F]"
              />
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <FilterIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            </div>
            <CartButton onClick={toggleCart} />
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-4 p-4 sm:p-6 md:h-screen md:flex-row md:overflow-hidden">

        {/* ── Left Column ─────────────────────────────────────────────────── */}
        <div className="w-full md:w-[45%] md:overflow-y-auto md:h-full">
          {showCart ? (
            <CartView />
          ) : (
            <>
              <ImageCarousel images={food.product_images} name={food.name} />

              <div className="mt-6 space-y-4">
                {/* Name + status badges */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-semibold">{food.name}</h1>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full text-white ${
                        food.status === "Available Today" ? "bg-green-500"
                        : food.status === "Out of Stock" ? "bg-red-500"
                        : "bg-orange-400"
                      }`}>
                        {food.status === "Out of Stock" ? "Sold Out"
                          : food.status === "Seasonal" ? "Pre-order"
                          : food.status}
                      </span>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#4FCA6A]/10 text-[#4FCA6A] border border-[#4FCA6A]/30">
                        {food.type}
                      </span>
                    </div>
                  </div>

                  {/* Quantity selector */}
                  {!isUnavailable && (
                    <div className="flex items-center border rounded-xl p-1 bg-[#E0E0E0] text-xs">
                      <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="p-1 hover:bg-gray-200 rounded">
                        <MinusIcon className="w-4 h-4" />
                      </button>
                      <span className="px-4 bg-card h-full flex items-center">{quantity}</span>
                      <button
                        onClick={() =>
                          setQuantity((q) =>
                            remainingBundleQuantity === null
                              ? q + 1
                              : Math.min(Math.max(1, remainingBundleQuantity), q + 1)
                          )
                        }
                        disabled={
                          remainingBundleQuantity !== null &&
                          (remainingBundleQuantity === 0 || quantity >= remainingBundleQuantity)
                        }
                        className="p-1 hover:bg-gray-200 rounded disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <PlusIcon className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Description */}
                <p className="text-sm text-gray-500">{food.description}</p>

                {/* Meta row */}
                <div className="flex flex-wrap gap-3 text-xs text-gray-400">
                  <span className="capitalize">{food.servingType.join(", ")}</span>
                  <span>·</span>
                  <span>{food.availability}</span>
                  {food.labels.length > 0 && (
                    <>
                      <span>·</span>
                      <div className="flex gap-1.5 flex-wrap">
                        {food.labels.map((label) => (
                          <span key={label} className="flex items-center gap-0.5 bg-gray-100 px-1.5 py-0.5 rounded-full">
                            {LABEL_ICONS[label] ?? null}
                            {label}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { icon: Truck, label: "Vendor delivery", text: "Food orders can be fulfilled directly by the vendor." },
                    { icon: CreditCard, label: "Coupon-ready", text: "Free-delivery coupons can skip payment at zero balance." },
                    { icon: MessageCircle, label: "Chat checkout", text: "Menu ordering can extend to WhatsApp and web chat." },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-gray-100 bg-white p-3">
                      <item.icon className="h-4 w-4 text-[#4FCA6A]" />
                      <p className="mt-2 text-xs font-semibold">{item.label}</p>
                      <p className="mt-1 text-[11px] leading-4 text-gray-500">{item.text}</p>
                    </div>
                  ))}
                </div>

                {/* ── SIMPLE: Portion selector ───────────────────────────── */}
                {food.type === "Simple" && food.portion.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-2">Choose a Portion</h3>
                    <div className="space-y-2">
                      {food.portion.map((p) => (
                        <button
                          key={p.uid}
                          onClick={() => { if ((p.branch_stock ?? p.stockQuantity) == null || Number(p.branch_stock ?? p.stockQuantity) > 0) setSelectedPortion(p); }}
                          disabled={(p.branch_stock ?? p.stockQuantity) != null && Number(p.branch_stock ?? p.stockQuantity) <= 0}
                          className={`flex w-full min-w-0 items-start justify-between gap-3 rounded-xl border-2 px-3 py-3 text-left text-sm transition-all sm:px-4 ${
                            selectedPortion?.uid === p.uid
                              ? "border-[#4FCA6A] bg-[#4FCA6A]/5"
                              : "border-gray-100 hover:border-gray-200"
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 flex-col items-start">
                            <span className="font-medium">{p.name}{(p.branch_stock ?? p.stockQuantity) != null && Number(p.branch_stock ?? p.stockQuantity) <= 0 ? " · Sold out" : ""}</span>
                            <span className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {p.startPrepTime}–{p.endPrepTime} mins · {p.servingPerServingType} {p.servingType}
                            </span>
                          </div>
                          <span className="shrink-0 font-semibold text-[#4FCA6A]">
                            {formatStoreCurrency(p.price)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── CUSTOMIZABLE: Serving type + add-on groups ─────────── */}
                {food.type === "Customizable" && food.addOnGroup.length > 0 && (
                  <div className="space-y-5">
                    {food.servingType.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold mb-2">Choose a Serving Type</h3>
                        <div className="space-y-2">
                          {food.servingType.map((type) => {
                            const price = food.servingTypePricing?.find(
                              (entry) => entry.servingType === type
                            )?.price || 0;
                            const isSelected = selectedServingType === type;
                            const serving = food.servingTypePricing?.find((entry) => entry.servingType === type);
                            const servingStock = serving?.branch_stock ?? serving?.stockQuantity;
                            const soldOut = servingStock != null && Number(servingStock) <= 0;

                            return (
                              <button
                                key={type}
                                onClick={() => { if (!soldOut) setSelectedServingType(type); }}
                                disabled={soldOut}
                                className={`flex w-full min-w-0 items-start justify-between gap-3 rounded-xl border-2 px-3 py-3 text-left text-sm transition-all sm:px-4 ${
                                  isSelected
                                    ? "border-[#4FCA6A] bg-[#4FCA6A]/5"
                                    : "border-gray-100 hover:border-gray-200"
                                }`}
                              >
                                <span className="min-w-0 break-words font-medium capitalize">{type}{soldOut ? " · Sold out" : ""}</span>
                                <span className="shrink-0 font-semibold text-[#4FCA6A]">
                                  {formatStoreCurrency(price)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {food.addOnGroup.map((group) => {
                      const selected = selectedAddOns[group.uid] || [];
                      return (
                        <div key={group.uid}>
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h3 className="text-sm font-semibold">{group.name}</h3>
                              <p className="text-xs text-gray-400">
                                {group.selection === "single" ? "Choose one" : `Choose up to ${group.maxSelection}`}
                                {group.isRequired && <span className="text-red-500 ml-1">*</span>}
                              </p>
                            </div>
                            {selected.length > 0 && (
                              <span className="text-xs text-[#4FCA6A] font-medium">
                                {selected
                                  .map((o) => o.quantity > 1 ? `${o.name} x${o.quantity}` : o.name)
                                  .join(", ")}
                              </span>
                            )}
                          </div>
                          <div className="space-y-2">
                            {group.addOnOptions.map((option) => {
                              const isSelected = isAddOnSelected(group.uid, option.uid);
                              const addOnQuantity = getAddOnQuantity(group.uid, option.uid);
                              return (
                                <div
                                  key={option.uid}
                                  onClick={() => handleAddOnToggle(group, option)}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      handleAddOnToggle(group, option);
                                    }
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  className={`flex w-full min-w-0 items-start justify-between gap-3 rounded-xl border-2 px-3 py-3 text-left text-sm transition-all sm:px-4 ${
                                    isSelected
                                      ? "border-[#4FCA6A] bg-[#4FCA6A]/5"
                                      : "border-gray-100 hover:border-gray-200"
                                  }`}
                                >
                                  <div className="flex min-w-0 flex-1 items-start gap-3">
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                      isSelected ? "border-[#4FCA6A] bg-[#4FCA6A]" : "border-gray-300"
                                    }`}>
                                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                    </div>
                                    <span className="min-w-0 break-words font-medium">{option.name}</span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-3">
                                    <span className="text-[#4FCA6A] font-semibold">
                                      +{formatStoreCurrency(option.price)}
                                    </span>
                                    {isSelected && (
                                      <div
                                        className="flex items-center gap-1 rounded-lg border border-[#4FCA6A]/30 bg-white p-0.5"
                                        onClick={(event) => event.stopPropagation()}
                                        onKeyDown={(event) => event.stopPropagation()}
                                      >
                                        <button
                                          type="button"
                                          aria-label={`Increase ${option.name} quantity`}
                                          onClick={() => updateAddOnQuantity(group.uid, option.uid, 1)}
                                          className="rounded p-1 text-[#4FCA6A] hover:bg-[#4FCA6A]/10"
                                        >
                                          <PlusIcon className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="min-w-5 text-center text-xs font-semibold">
                                          {addOnQuantity}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label={`Decrease ${option.name} quantity`}
                                          onClick={() => updateAddOnQuantity(group.uid, option.uid, -1)}
                                          className="rounded p-1 text-gray-500 hover:bg-gray-100"
                                        >
                                          <MinusIcon className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* ── BUNDLE: Bundle slots ───────────────────────────────── */}
                {food.type === "Bundle" && food.bundleConfig.length > 0 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="text-sm font-semibold mb-2">Choose a bundle</h3>
                      <div className="space-y-2">
                        {food.bundleConfig.map((bundle) => (
                          <button type="button"
                            key={bundle.uid}
                            onClick={() => setSelectedBundle(bundle)}
                            disabled={(bundle.branch_stock ?? bundle.stockQuantity) != null && Number(bundle.branch_stock ?? bundle.stockQuantity) <= 0}
                            className={`flex w-full items-center justify-between px-4 py-3 rounded-xl border text-left disabled:opacity-50 ${selectedBundle?.uid === bundle.uid ? "border-[var(--store-primary)] bg-[var(--store-primary)]/5" : "border-gray-100 bg-gray-50"}`}
                          >
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">{bundle.name}</span>
                              <span className="text-xs text-gray-400">{bundle.category}</span>
                            </div>
                            <span className="text-sm font-semibold text-[#4FCA6A]">
                              {formatStoreCurrency(bundle.price)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {food.addOnGroup.map((group) => {
                      const selected = selectedAddOns[group.uid] || [];
                      return (
                        <div key={group.uid}>
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h3 className="text-sm font-semibold">{group.name}</h3>
                              <p className="text-xs text-gray-400">
                                {group.selection === "single" ? "Choose one" : `Choose up to ${group.maxSelection}`}
                                {group.isRequired && <span className="text-red-500 ml-1">*</span>}
                              </p>
                            </div>
                            {selected.length > 0 && (
                              <span className="text-xs text-[#4FCA6A] font-medium">
                                {selected
                                  .map((o) => o.quantity > 1 ? `${o.name} x${o.quantity}` : o.name)
                                  .join(", ")}
                              </span>
                            )}
                          </div>
                          <div className="space-y-2">
                            {group.addOnOptions.map((option) => {
                              const isSelected = isAddOnSelected(group.uid, option.uid);
                              const addOnQuantity = getAddOnQuantity(group.uid, option.uid);
                              return (
                                <div
                                  key={option.uid}
                                  onClick={() => handleAddOnToggle(group, option)}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      handleAddOnToggle(group, option);
                                    }
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 text-sm transition-all ${
                                    isSelected
                                      ? "border-[#4FCA6A] bg-[#4FCA6A]/5"
                                      : "border-gray-100 hover:border-gray-200"
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                                      isSelected ? "border-[#4FCA6A] bg-[#4FCA6A]" : "border-gray-300"
                                    }`}>
                                      {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                    </div>
                                    <span className="font-medium">{option.name}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className="text-[#4FCA6A] font-semibold">
                                      +{formatStoreCurrency(option.price)}
                                    </span>
                                    {isSelected && (
                                      <div
                                        className="flex items-center gap-1 rounded-lg border border-[#4FCA6A]/30 bg-white p-0.5"
                                        onClick={(event) => event.stopPropagation()}
                                        onKeyDown={(event) => event.stopPropagation()}
                                      >
                                        <button
                                          type="button"
                                          aria-label={`Increase ${option.name} quantity`}
                                          onClick={() => updateAddOnQuantity(group.uid, option.uid, 1)}
                                          className="rounded p-1 text-[#4FCA6A] hover:bg-[#4FCA6A]/10"
                                        >
                                          <PlusIcon className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="min-w-5 text-center text-xs font-semibold">
                                          {addOnQuantity}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label={`Decrease ${option.name} quantity`}
                                          onClick={() => updateAddOnQuantity(group.uid, option.uid, -1)}
                                          className="rounded p-1 text-gray-500 hover:bg-gray-100"
                                        >
                                          <MinusIcon className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* ── Price + Add to Cart ────────────────────────────────── */}
                <Card className="shadow-none border-[#F5F5F5] dark:border-[#1F1F1F]">
                  <CardContent className="flex flex-col items-stretch gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <span className="text-xs text-gray-500">Total Price</span>
                      <h3 className="text-xl font-bold">
                        {totalPrice > 0 ? formatStoreCurrency(totalPrice) : "—"}
                      </h3>
                      {quantity > 1 && basePrice > 0 && (
                        <p className="text-xs text-gray-400">
                          {formatStoreCurrency(basePrice)} × {quantity}
                        </p>
                      )}
                    </div>

                    {isUnavailable ? (
                      <span className="text-sm px-4 py-2 rounded-xl bg-gray-100 text-gray-400 font-medium">
                        Sold Out
                      </span>
                    ) : (
                      <Button
                        onClick={handleAddToCart}
                        disabled={!isReadyToAdd || remainingBundleQuantity === 0}
                      >
                        {remainingBundleQuantity === 0
                          ? `Stock Limit Reached (${currentCartQty})`
                          : currentCartQty > 0
                          ? `In Cart (${currentCartQty})`
                          : "Add to Cart"}
                      </Button>
                    )}
                  </CardContent>
                  {currentCartQty > 0 && (
                    <div className="px-6 pb-4 text-xs text-green-600 text-center">
                      ✓ {currentCartQty} of this selection already in cart
                    </div>
                  )}
                </Card>

                {/* Product details card */}
                <Card className="shadow-none border-[#F5F5F5] dark:border-[#1F1F1F]">
                  <CardHeader className="border-b border-[#F5F5F5] text-sm font-semibold">
                    <h3>Item Details</h3>
                  </CardHeader>
                  <CardContent className="pt-4 grid grid-cols-2 gap-2 text-xs">
                    <div><span className="font-semibold">Type:</span> {food.type}</div>
                    <div><span className="font-semibold">Status:</span> {food.status}</div>
                    <div><span className="font-semibold">Availability:</span> {food.availability}</div>
                    <div><span className="font-semibold">Category:</span> {food.category.join(", ")}</div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>

        {/* ── Right Column — Related Items ─────────────────────────────────── */}
        <div className="w-full md:w-[55%] md:overflow-y-auto md:h-full">
          <div className="hidden md:flex items-center justify-between mb-6 sticky top-0 bg-[#FCFCFC] z-10 pb-4">
            <Link href={`/storefront/${storeId}`}><Logo /></Link>
            <div className="flex gap-2">
              <div className="relative flex items-center">
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full sm:w-64 md:w-84 pl-8 pr-8 py-2 text-xs sm:text-sm dark:bg-background rounded-lg border-[#F5F5F5] dark:border-[#1F1F1F]"
                />
                <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <FilterIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
              <CartButton onClick={toggleCart} />
            </div>
          </div>

          <h3 className="font-semibold mb-4">You might also like</h3>
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3">
            {relatedItems
              .filter((item) =>
                item.name.toLowerCase().includes(searchQuery.toLowerCase())
              )
              .map((item) => {
                const cardPrice = getFoodCardPrice(item);

                return (
                  <Link key={item.uid} href={`/storefront/${storeId}/food/${item.uid}`} className="block min-w-0">
                    <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#F5F5F5] hover:border-[#4FCA6A] transition-colors cursor-pointer">
                      <div className="relative w-full h-36 rounded-t-2xl overflow-hidden">
                        <Image
                          src={item.product_images[0] || Banner}
                          alt={item.name}
                          fill
                          className="object-cover"
                          sizes="(max-width: 419px) 90vw, (max-width: 1023px) 45vw, 20vw"
                        />
                      </div>
                      <div className="mt-auto min-w-0 p-3">
                        <p className="break-words text-sm font-medium leading-5 line-clamp-2">{item.name}</p>
                        <div className="mt-2 flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between">
                          {cardPrice !== null && (
                            <span className="min-w-0 break-words text-sm font-semibold">{formatStoreCurrency(cardPrice)}</span>
                          )}
                          <span className={`max-w-full break-words text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                            item.type === "Customizable"
                              ? "bg-[#4FCA6A]/10 text-[#4FCA6A]"
                              : item.type === "Bundle"
                              ? "bg-purple-50 text-purple-600"
                              : "bg-blue-50 text-blue-600"
                          }`}>
                            {item.type}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Page;
