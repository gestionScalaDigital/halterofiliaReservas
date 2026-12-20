"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/lib/types";
import { btn, cn, type BtnVariant } from "./ui";

type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  confirm,
  compact,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
  compact?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      {state?.message && (
        <p
          role="status"
          className={cn(
            "rounded-lg text-sm font-medium",
            compact ? "mt-1.5 basis-full text-xs" : "mt-3 px-3 py-2",
            state.ok
              ? compact
                ? "text-plate-green"
                : "bg-plate-green/10 text-plate-green"
              : compact
                ? "text-plate-red"
                : "bg-plate-red/10 text-plate-red"
          )}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  pendingText = "Procesando…",
  name,
  value,
}: {
  children: React.ReactNode;
  variant?: BtnVariant;
  size?: "sm" | "md";
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(btn(variant, size), className)}
      onClick={(e) => {
        // El botón presionado no siempre viaja en el FormData: lo copiamos a un campo oculto
        if (!name) return;
        const form = e.currentTarget.form;
        if (!form) return;
        let input = form.querySelector<HTMLInputElement>(`input[type="hidden"][data-submitter="${name}"]`);
        if (!input) {
          input = document.createElement("input");
          input.type = "hidden";
          input.name = name;
          input.dataset.submitter = name;
          form.appendChild(input);
        }
        input.value = value ?? "";
      }}
    >
      {pending ? pendingText : children}
    </button>
  );
}
