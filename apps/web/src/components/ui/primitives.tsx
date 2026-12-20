import type { ComponentProps, ReactNode } from "react";
import { useId, cloneElement, isValidElement } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, type LucideIcon } from "lucide-react";
import { Button } from "./button";
export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={"control " + (props.className ?? "")} />;
}
export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={"control " + (props.className ?? "")} />;
}
export function Textarea(props: ComponentProps<"textarea">) {
  return (
    <textarea
      rows={3}
      {...props}
      className={"control " + (props.className ?? "")}
    />
  );
}
export function Field({
  label,
  error,
  children,
  hint,
}: {
  label: string;
  error?: string;
  children: ReactNode;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 content-start gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      {isValidElement<ComponentProps<"input">>(children)
        ? cloneElement(children, {
            id,
            "aria-invalid": Boolean(error),
            "aria-describedby": hint || error ? id + "-help" : undefined,
          })
        : children}
      <div id={id + "-help"} className="empty:hidden">
        {hint && (
          <span className="text-xs font-normal text-stone-500">{hint}</span>
        )}
        {error && (
          <span role="alert" className="text-xs text-red-700">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={
        "studio-panel rounded-2xl border border-[#e8e1e6] bg-white p-5 shadow-sm md:p-6 " +
        className
      }
    >
      {children}
    </section>
  );
}
export function Heading({
  title,
  description,
  filter,
  children,
}: {
  title: string;
  description?: string;
  filter?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className={"page-heading" + (filter ? " filtered" : "")}>
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h1 className="text-[32px] leading-tight tracking-tight">{title}</h1>
        {description && (
          <p className="mt-2 text-sm text-stone-500">{description}</p>
        )}
      </div>
      {filter && <div className="page-filter">{filter}</div>}
      {children}
    </header>
  );
}
export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-full bg-[#f0eaf2] px-2.5 py-1 text-xs font-medium text-[#685473]">
      {children}
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-sm text-stone-500">{children}</p>;
}
export function ErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      {error instanceof Error ? error.message : "Unable to load this page."}
      {retry && (
        <Button variant="outline" onClick={retry} className="ml-3">
          Reload
        </Button>
      )}
    </div>
  );
}
export function Loading() {
  return (
    <p role="status" className="studio-loading py-12 text-stone-500">
      Loading…
    </p>
  );
}
export function Modal({
  title,
  description,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  description: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="studio-overlay fixed inset-0 z-40 bg-stone-900/35 backdrop-blur-sm" />
        <Dialog.Content className="studio-modal fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-2xl bg-white p-6 shadow-xl">
          <Dialog.Title className="display pr-10 text-2xl [overflow-wrap:anywhere]">
            {title}
          </Dialog.Title>
          <Dialog.Description className="mt-2 mb-6 text-sm text-stone-500">
            {description}
          </Dialog.Description>
          <Dialog.Close asChild>
            <Button
              variant="ghost"
              aria-label="Close dialog"
              className="absolute top-3 right-3 p-2"
            >
              <X size={18} />
            </Button>
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Attribution() {
  return (
    <a
      href="https://codename.au/"
      target="_blank"
      rel="noreferrer"
      className="flex items-center justify-between gap-2 rounded-lg bg-[#25282a] px-3 py-2 text-[9px] text-stone-300 uppercase tracking-wide"
    >
      Produced by{" "}
      <img
        src="/admin/branding/codename-logo-acid-dark.svg"
        alt="Codename"
        className="h-auto w-[51%] max-w-26"
      />
    </a>
  );
}

export function SectionTitle({
  icon: Icon,
  tone,
  title,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
}) {
  return (
    <h2 className="flex items-center gap-3">
      <span
        className={
          "grid size-10 shrink-0 place-items-center rounded-[14px] " + tone
        }
      >
        <Icon size={20} strokeWidth={1.9} />
      </span>
      {title}
    </h2>
  );
}
