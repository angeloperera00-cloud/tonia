import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authProblem, isSignedIn } from "@/lib/auth/session";
import { configuredPassword } from "@/lib/auth/config";
import { LoginForm } from "@/components/auth/login-form";
import { BrandMark } from "@/components/shell/brand";

export const metadata: Metadata = { title: "Accedi" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await isSignedIn()) redirect("/");
  const { next } = await searchParams;
  const problem = await authProblem();
  const dev = configuredPassword()?.isDev ?? false;

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(56rem_22rem_at_50%_-8%,rgb(22_131_75/0.13),transparent_70%)]" />
      <div className="relative w-full max-w-[400px] rounded-[28px] border bg-card px-6 py-9 shadow-[0_24px_60px_-28px_rgb(18_62_48/0.35)] sm:px-9">
        <div className="flex flex-col items-center text-center">
          <BrandMark size={60} />
          <h1 className="mt-4 text-[24px] font-bold tracking-[0.1em] text-forest">TONIA</h1>
          <p className="text-[14px] text-muted-foreground">Allenamento &amp; Alimentazione</p>
        </div>
        {problem ? (
          <p role="alert" className="mt-7 rounded-2xl bg-warning-soft px-4 py-3 text-[14px] leading-relaxed">
            {problem}
          </p>
        ) : (
          <LoginForm next={typeof next === "string" ? next : undefined} devHint={dev} />
        )}
      </div>
      <p className="relative mt-6 text-[12.5px] text-muted-foreground">Area privata</p>
    </div>
  );
}
