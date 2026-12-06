"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <p className="text-[18px] font-semibold">Qualcosa è andato storto</p>
      <p className="mt-1 text-[15px] text-muted-foreground">{error.message && !error.digest ? error.message : "Riprova tra qualche istante."}</p>
      <Button className="mt-5" onClick={reset}>
        Riprova
      </Button>
    </div>
  );
}
