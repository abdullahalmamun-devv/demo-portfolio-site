import { Moon, Sun } from "lucide-react";
import { useTheme } from "../lib/theme";
import { cn } from "../lib/utils";

export function ThemeToggle({
  showLabel = false,
  className = "",
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        "group relative inline-flex cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]",
        showLabel ? "h-8 px-2.5 text-xs font-medium" : "h-8 w-8",
        className,
      )}
    >
      {/* Celestial rise/set aperture: Sun sits in day, sinks as Moon rises into night */}
      <span className="relative h-4 w-4 overflow-hidden" aria-hidden="true">
        <Sun
          size={15}
          strokeWidth={1.75}
          data-celestial-icon="true"
          className={cn(
            "absolute inset-0 m-auto transition-[transform,opacity] duration-500 ease-out",
            isDark ? "translate-y-4 -rotate-45 opacity-0" : "translate-y-0 rotate-0 opacity-100",
          )}
        />
        <Moon
          size={15}
          strokeWidth={1.75}
          data-celestial-icon="true"
          className={cn(
            "absolute inset-0 m-auto transition-[transform,opacity] duration-500 ease-out",
            isDark ? "translate-y-0 rotate-0 opacity-100" : "translate-y-4 rotate-45 opacity-0",
          )}
        />
      </span>
      {showLabel ? <span>{isDark ? "Dark" : "Light"}</span> : null}
    </button>
  );
}
