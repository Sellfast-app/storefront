"use client";

import { usePathname } from "next/navigation";
import BranchShopping from "@/components/branch-shopping";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname?.endsWith("/events")) return <>{children}</>;

  return <BranchShopping>{children}</BranchShopping>;
}
