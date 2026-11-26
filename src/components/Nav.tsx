import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import {
  Menu,
  X,
  ArrowUpRight,
  Github,
  Linkedin,
  Home,
  Layers,
  BookOpen,
  Mail,
} from "lucide-react";
import { PixelMonogram } from "./PixelMonogram";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { to: "/", label: "Overview" },
  { to: "/ventures", label: "Ventures" },
  { to: "/case-studies", label: "Case Studies" },
  { to: "/skills", label: "Skills" },
  { to: "/tools", label: "Tools" },
  { to: "/blogs", label: "Articles" },
] as const;

const mobileDockLinks = [
  { to: "/", label: "Home", icon: Home, exact: true },
  { to: "/ventures", label: "Ventures", icon: Layers, exact: false },
  { to: "/blogs", label: "Articles", icon: BookOpen, exact: false },
  { to: "/contact", label: "Contact", icon: Mail, exact: false },
] as const;

export function Nav() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <>
      {/* Mobile Backdrop Scrim */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 dark:bg-black/75 backdrop-blur-sm md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <header className="fixed top-0 inset-x-0 z-50">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 pt-2.5 sm:pt-4">
          <nav
            aria-label="Primary Navigation"
            className="glass flex items-center justify-between rounded-xl px-3.5 py-2 sm:px-4 sm:py-2.5 shadow-xs"
          >
            {/* Brand */}
            <Link to="/" className="flex items-center gap-2.5 group shrink-0">
              <span className="h-8 w-8 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] flex items-center justify-center text-[var(--foreground)] transition-colors group-hover:border-[var(--border-strong)]">
                <PixelMonogram size={20} />
              </span>
              <span className="font-display text-sm font-semibold tracking-tight text-[var(--foreground)] transition-opacity group-hover:opacity-80">
                Abdullah Al Mamun
              </span>
            </Link>

            {/* Desktop Nav Pills */}
            <ul className="hidden md:flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/80 p-1">
              {links.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    activeOptions={{ exact: l.to === "/" }}
                    activeProps={{
                      className:
                        "bg-[var(--surface)] text-[var(--foreground)] font-medium shadow-xs border border-[var(--border)]",
                    }}
                    inactiveProps={{
                      className:
                        "border border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
                    }}
                    className="inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-1 text-xs transition-colors"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Desktop Right Actions */}
            <div className="hidden md:flex items-center gap-2">
              <ThemeToggle />
              <a
                href="https://github.com/abdullahalmamun-devv"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub Profile"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)]"
              >
                <Github className="h-4 w-4" strokeWidth={1.75} />
              </a>
              <a
                href="https://www.linkedin.com/in/abdullah-al-mamun-b07295329/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn Profile"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)]"
              >
                <Linkedin className="h-4 w-4" strokeWidth={1.75} />
              </a>
              <Link
                to="/contact"
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
              >
                Contact
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Mobile Right Actions */}
            <div className="flex items-center gap-2 md:hidden">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)]"
                aria-label="Toggle Navigation Menu"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </nav>

          {/* Mobile Dropdown Menu (100% opaque surface) */}
          {mobileMenuOpen && (
            <div className="relative z-50 mt-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3.5 sm:p-4 md:hidden shadow-[var(--card-shadow)] max-h-[calc(100vh-90px)] overflow-y-auto">
              <ul className="space-y-1.5">
                {links.map((l) => (
                  <li key={l.to}>
                    <Link
                      to={l.to}
                      onClick={() => setMobileMenuOpen(false)}
                      activeOptions={{ exact: l.to === "/" }}
                      activeProps={{
                        className:
                          "bg-[var(--surface-subtle)] border-[var(--border-strong)] text-[var(--foreground)] font-semibold",
                      }}
                      inactiveProps={{
                        className:
                          "bg-[var(--surface)] border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--surface-subtle)] hover:text-[var(--foreground)]",
                      }}
                      className="flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm transition-colors"
                    >
                      <span className="font-medium">{l.label}</span>
                      <ArrowUpRight className="h-4 w-4 text-[var(--muted-foreground)]" />
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-4 pt-3.5 border-t border-[var(--border)] flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="https://github.com/abdullahalmamun-devv"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] py-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    <Github className="h-4 w-4" />
                    GitHub
                  </a>
                  <a
                    href="https://www.linkedin.com/in/abdullah-al-mamun-b07295329/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] py-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    <Linkedin className="h-4 w-4" />
                    LinkedIn
                  </a>
                </div>
                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90"
                >
                  Direct Contact / Hire Me
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Restrained 4-Column Mobile Bottom Navigation Bar */}
      {!mobileMenuOpen && (
        <div className="fixed bottom-0 inset-x-0 z-40 md:hidden">
          <nav
            aria-label="Mobile Bottom Navigation"
            className="w-full border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-xl px-2 pt-2 pb-[max(env(safe-area-inset-bottom),8px)]"
          >
            <div className="grid grid-cols-4 items-center max-w-md mx-auto">
              {mobileDockLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    activeOptions={{ exact: item.exact }}
                    activeProps={{ className: "text-[var(--foreground)] font-medium" }}
                    inactiveProps={{
                      className: "text-[var(--muted-foreground)] hover:text-[var(--foreground)]",
                    }}
                    className="flex flex-col items-center justify-center gap-1 py-1.5 transition-colors text-center"
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    <span className="text-[11px] leading-none tracking-tight">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
