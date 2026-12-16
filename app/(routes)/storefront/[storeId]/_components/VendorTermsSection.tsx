"use client";

import { useEffect, useState } from "react";

type StorePolicyResponse = {
  store_name?: string;
  metadata?: { storefront_terms_of_use?: string };
};

export default function VendorTermsSection({ storeId }: { storeId: string }) {
  const [policy, setPolicy] = useState<StorePolicyResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/stores/${encodeURIComponent(storeId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return null;
        const result = await response.json();
        return (result?.data?.storeDetails || result?.data || result?.store || result) as StorePolicyResponse;
      })
      .then((store) => {
        if (!controller.signal.aborted) setPolicy(store);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPolicy(null);
      });

    return () => controller.abort();
  }, [storeId]);

  const terms = policy?.metadata?.storefront_terms_of_use?.trim();
  if (!policy || !terms) return null;

  return (
    <section aria-labelledby="vendor-store-terms" className="space-y-4 border-b border-[#E8E8E8] pb-10">
      <p className="text-sm font-bold uppercase text-[#4FCA6A]">{policy.store_name || "This Store"}</p>
      <h2 id="vendor-store-terms" className="text-2xl font-bold text-[#061400] md:text-3xl">
        Store Terms and Conditions
      </h2>
      <div className="whitespace-pre-wrap break-words text-sm leading-7 text-[#5F665D] md:text-base">
        {terms}
      </div>
    </section>
  );
}
