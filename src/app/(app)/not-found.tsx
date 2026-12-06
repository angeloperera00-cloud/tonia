import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <p className="text-[18px] font-semibold">Pagina non trovata</p>
      <p className="mt-1 text-[15px] text-muted-foreground">Forse è stata eliminata.</p>
      <Button asChild className="mt-5">
        <Link href="/">Torna alla home</Link>
      </Button>
    </div>
  );
}
