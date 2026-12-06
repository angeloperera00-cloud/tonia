"use client";

import * as React from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { signInAction } from "@/lib/actions/auth";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function LoginForm({ next, devHint }: { next?: string; devHint: boolean }) {
  const [state, action, pending] = React.useActionState(signInAction, null);
  const [visible, setVisible] = React.useState(false);

  return (
    <form action={action} className="mt-8 flex flex-col gap-4">
      {/* Lets password managers remember the login */}
      <input type="text" name="username" autoComplete="username" value="tonia" readOnly hidden />
      <input type="hidden" name="next" value={next ?? ""} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            required
            className="h-12 rounded-2xl pr-12 pl-11"
            aria-invalid={state?.error ? true : undefined}
            aria-describedby={state?.error ? "login-error" : undefined}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute top-1/2 right-1.5 grid size-10 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
            aria-label={visible ? "Nascondi password" : "Mostra password"}
          >
            {visible ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
        {state?.error && (
          <p id="login-error" role="alert" className="text-[13.5px] font-medium text-destructive">
            {state.error}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" loading={pending} className="w-full">
        Accedi
      </Button>
      {devHint && <p className="text-center text-[12.5px] text-muted-foreground">Modalità sviluppo: la password è «tonia-dev».</p>}
    </form>
  );
}
