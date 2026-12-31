import BranchShopping from "@/components/branch-shopping";
import NewYearConfetti from "@/components/new-year-confetti";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <NewYearConfetti />
      <BranchShopping>{children}</BranchShopping>
    </>
  );
}
