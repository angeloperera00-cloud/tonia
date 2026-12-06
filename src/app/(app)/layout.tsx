import { requirePage } from "@/lib/auth/session";
import { AppShell } from "@/components/shell/app-shell";
import { ConfirmProvider } from "@/components/common/confirm";
import { TooltipProvider } from "@/components/ui/overlays";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requirePage();
  return (
    <TooltipProvider delayDuration={300}>
      <ConfirmProvider>
        <AppShell>{children}</AppShell>
      </ConfirmProvider>
    </TooltipProvider>
  );
}
