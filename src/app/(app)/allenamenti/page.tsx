import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { listWorkouts } from "@/lib/data/repo";
import { PageHeader } from "@/components/shell/app-shell";
import { PlanList } from "@/components/plans/plan-list";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Allenamenti" };
export const dynamic = "force-dynamic";

export default async function WorkoutsPage() {
  const items = await listWorkouts();
  return (
    <div className="mx-auto w-full max-w-[880px]">
      <PageHeader
        title="Allenamenti"
        description="Le tue schede di allenamento."
        action={
          <Button asChild>
            <Link href="/allenamenti/nuova">
              <Plus /> Nuova scheda
            </Link>
          </Button>
        }
      />
      <PlanList kind="workout" items={items} />
    </div>
  );
}
