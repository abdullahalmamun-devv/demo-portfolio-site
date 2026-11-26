import type { ReactNode } from "react";

export function TechChip({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: "default" | "accent" | "success";
}) {
  const variantStyles = {
    default:
      "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--foreground-secondary)] hover:border-[var(--border-strong)]",
    accent: "border-[var(--accent-blue)]/25 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]",
    success:
      "border-[var(--status-emerald)]/25 bg-[var(--status-emerald-soft)] text-[var(--status-emerald)]",
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${variantStyles}`}
    >
      {children}
    </span>
  );
}
