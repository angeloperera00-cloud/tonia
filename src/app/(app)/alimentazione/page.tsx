import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { listNutrition } from "@/lib/data/repo";
import { PageHeader } from "@/components/shell/app-shell";
import { PlanList } from "@/components/plans/plan-list";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Alimentazione" };
export const dynamic = "force-dynamic";

export default async function NutritionPage() {
  const items = await listNutrition();
  return (
    <div className="mx-auto w-full max-w-[880px]">
      <PageHeader
        title="Alimentazione"
        description="I tuoi piani alimentari."
        action={
          <Button asChild>
            <Link href="/alimentazione/nuovo">
              <Plus /> Nuovo piano
            </Link>
          </Button>
        }
      />
      <PlanList kind="nutrition" items={items} />
    </div>
  );
}
