import { Reveal } from "./Reveal";

export function SectionHeader({
  eyebrow,
  title,
  description,
  badge,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  badge?: string;
}) {
  return (
    <Reveal className="max-w-3xl">
      {eyebrow ? (
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 bg-[var(--accent-blue)]" aria-hidden="true" />
          <span className="font-mono text-xs font-semibold tracking-wider uppercase text-[var(--accent-blue)]">
            {eyebrow}
          </span>
          {badge && (
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--muted-foreground)]">
              {badge}
            </span>
          )}
        </div>
      ) : null}
      <h1
        className={`${eyebrow ? "mt-2" : ""} text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl lg:text-4xl`}
      >
        {title}
      </h1>
      {description ? (
        <p className="mt-2 text-sm text-[var(--foreground-secondary)] leading-relaxed sm:text-base">
          {description}
        </p>
      ) : null}
    </Reveal>
  );
}
