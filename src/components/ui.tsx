"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/format";
import type { Entry, Movie, Role } from "@/lib/types";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-ink">
      <img src="/logo.png" alt="" className="h-14 w-auto shrink-0" />
      {!compact && (
        <span className="text-[17px] font-semibold tracking-tight">
          Cine<span className="text-accent-fg">Together</span>
        </span>
      )}
    </Link>
  );
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1320px] px-4 pb-28 pt-6 sm:px-6 md:pb-16 md:pt-8", className)}>{children}</div>;
}

const buttonStyles = {
  primary: "bg-accent text-accent-ink hover:brightness-110",
  ghost: "border border-line bg-transparent text-ink hover:bg-card-2",
  good: "bg-good text-good-ink hover:brightness-110",
  quiet: "bg-card-2 text-ink hover:brightness-110",
  love: "bg-love text-white hover:brightness-110",
};

export function buttonClass(variant: keyof typeof buttonStyles = "primary", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
    buttonStyles[variant],
    className,
  );
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted">{label}</span>
      <input
        {...props}
        className={cn(
          "h-12 w-full rounded-2xl border border-line bg-bg px-4 text-ink outline-none transition placeholder:text-faint focus:border-accent-fg",
          props.className,
        )}
      />
    </label>
  );
}

export function Select({ children, className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative min-w-0">
      <select
        {...props}
        className={cn("h-11 w-full min-w-0 appearance-none truncate rounded-full border border-line bg-card pl-4 pr-11 text-sm text-ink transition-colors enabled:hover:border-accent-fg focus:border-accent-fg forced-colors:appearance-auto forced-colors:pr-4", className)}
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted forced-colors:hidden" />
    </div>
  );
}

export function Avatar({ name, role, size = "md", src }: { name: string; role: Role; size?: "sm" | "md" | "lg"; src?: string | null }) {
  const box = size === "sm" ? "size-7 text-xs" : size === "lg" ? "size-12 text-lg" : "size-9 text-sm";
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold",
        box,
        role === "me" ? "bg-accent text-accent-ink" : "bg-[#c084fc] text-[#1b0b24]",
      )}
      aria-hidden
    >
      {src ? <img src={src} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  );
}

export function statusMeta(entry?: Entry) {
  if (!entry) return null;
  if (entry.favorite && entry.status !== "watched") return { key: "love" as const, label: "Любимый" };
  if (entry.status === "watched") return { key: "watched" as const, label: "Просмотрен", loved: entry.favorite };
  if (entry.status === "later") return { key: "later" as const, label: "Отложен" };
  return entry.status === "want" ? { key: "want" as const, label: "Хочу посмотреть" } : null;
}

const pillClass = {
  want: "bg-card-2 text-muted",
  watched: "bg-[color-mix(in_srgb,var(--good)_18%,transparent)] text-good",
  love: "bg-[color-mix(in_srgb,var(--love)_18%,transparent)] text-love",
  later: "bg-[color-mix(in_srgb,var(--gold)_18%,transparent)] text-gold",
};

export function StatusBadge({ entry, className }: { entry?: Entry; className?: string }) {
  const meta = statusMeta(entry);
  if (!meta) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold", pillClass[meta.key], className)}>
      {meta.label}
      {"loved" in meta && meta.loved ? <HeartDot /> : null}
    </span>
  );
}

function HeartDot() {
  return (
    <svg width="10" height="10" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
      <path d="M10 16.5 3.4 9.8a3.8 3.8 0 0 1 5.4-5.4L10 5.6l1.2-1.2a3.8 3.8 0 0 1 5.4 5.4L10 16.5Z" />
    </svg>
  );
}

export function Ratings({ movie, className }: { movie: Movie; className?: string }) {
  if (!movie.rating) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted", className)}>
      <span className="inline-flex items-center gap-1.5">
        <i className="size-1.5 rounded-full bg-gold" />
        TMDB <b className="font-semibold text-ink tabular-nums">{movie.rating.toFixed(1)}</b>
      </span>
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-card/60 px-6 py-12 text-center">
      <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-card-2 text-accent-fg">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <rect x="3" y="4" width="7" height="16" rx="1.5" />
          <rect x="14" y="4" width="7" height="16" rx="1.5" />
        </svg>
      </div>
      <h3 className="font-serif text-2xl">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Boot() {
  return (
    <div className="min-h-screen bg-bg">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between px-4 py-4 sm:px-6">
        <div className="skeleton h-8 w-40 rounded-full" />
        <div className="skeleton size-9 rounded-full" />
      </div>
      <div className="mx-auto max-w-[1320px] px-4 pt-10 sm:px-6">
        <div className="skeleton mb-4 h-4 w-40 rounded-full" />
        <div className="skeleton h-16 w-full max-w-xl rounded-2xl" />
        <div className="skeleton mt-6 h-14 w-full rounded-full" />
        <div className="mt-12 flex gap-3 overflow-hidden">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="w-[180px] shrink-0">
              <div className="skeleton aspect-[2/3] rounded-2xl" />
              <div className="skeleton mt-3 h-4 w-3/4 rounded-full" />
              <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
