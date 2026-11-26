import { Link } from "@tanstack/react-router";
import { Github, Linkedin, Mail, ArrowUpRight } from "lucide-react";
import { PixelMonogram } from "./PixelMonogram";

export function Footer() {
  return (
    <footer className="mt-10 sm:mt-14 border-t border-[var(--border)] bg-[var(--surface)] pb-20 md:pb-0 transition-colors">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          {/* Brand Info */}
          <div className="max-w-sm">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <span className="h-7 w-7 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] flex items-center justify-center text-[var(--foreground)] transition-colors group-hover:border-[var(--border-strong)]">
                <PixelMonogram size={18} />
              </span>
              <span className="font-display text-sm sm:text-base font-semibold tracking-tight text-[var(--foreground)] transition-opacity group-hover:opacity-80">
                Abdullah Al Mamun
              </span>
            </Link>
            <p className="mt-3 text-xs leading-relaxed text-[var(--muted-foreground)]">
              Senior Full-Stack Systems Engineer &amp; Tech Founder. Available for high-impact
              contracts &amp; remote engineering roles worldwide. Architecting scalable digital
              infrastructure with zero downtime.
            </p>
            <div className="mt-4 flex items-center gap-2 text-[11px] font-mono text-[var(--muted-foreground)]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--status-live)] shrink-0"
                aria-hidden="true"
              />
              <span>All 4 Platforms Operational · Available Globally (UTC+6)</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="flex flex-wrap gap-6 sm:gap-10 text-xs">
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]">
                Navigation
              </div>
              <ul className="mt-3 space-y-2 text-[var(--muted-foreground)]">
                <li>
                  <Link to="/" className="hover:text-[var(--foreground)] transition-colors">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link to="/ventures" className="hover:text-[var(--foreground)] transition-colors">
                    4 Live Platforms
                  </Link>
                </li>
                <li>
                  <Link
                    to="/case-studies"
                    className="hover:text-[var(--foreground)] transition-colors"
                  >
                    Incident Post-Mortems &amp; Code
                  </Link>
                </li>
                <li>
                  <Link to="/skills" className="hover:text-[var(--foreground)] transition-colors">
                    Stack &amp; Linux Hardening
                  </Link>
                </li>
                <li>
                  <Link to="/tools" className="hover:text-[var(--foreground)] transition-colors">
                    Developer Tools &amp; Stack
                  </Link>
                </li>
                <li>
                  <Link to="/blogs" className="hover:text-[var(--foreground)] transition-colors">
                    Engineering Blogs &amp; Notes
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[var(--foreground)] transition-colors">
                    Hire / Contract Me
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]">
                Live Platforms
              </div>
              <ul className="mt-3 space-y-2 text-[var(--muted-foreground)]">
                <li>
                  <a
                    href="https://subsdrop.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--foreground)] font-medium hover:underline underline-offset-4 transition-colors"
                  >
                    SubsDrop.com <ArrowUpRight className="h-3 w-3 text-[var(--muted-foreground)]" />
                  </a>
                  <span className="block text-[11px] text-[var(--muted-foreground)]">
                    Digital Tools SaaS
                  </span>
                </li>
                <li className="pt-1">
                  <a
                    href="https://quickmation.online"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--foreground)] font-medium hover:underline underline-offset-4 transition-colors"
                  >
                    QuickMation.online{" "}
                    <ArrowUpRight className="h-3 w-3 text-[var(--muted-foreground)]" />
                  </a>
                  <span className="block text-[11px] text-[var(--muted-foreground)]">
                    Enterprise AI Automation
                  </span>
                </li>
                <li className="pt-1">
                  <a
                    href="https://www.protrainerit.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--foreground)] font-medium hover:underline underline-offset-4 transition-colors"
                  >
                    ProTrainerIT.com{" "}
                    <ArrowUpRight className="h-3 w-3 text-[var(--muted-foreground)]" />
                  </a>
                  <span className="block text-[11px] text-[var(--muted-foreground)]">
                    Technical Academy &amp; LMS
                  </span>
                </li>
                <li className="pt-1">
                  <a
                    href="https://www.monetrix.shop"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--foreground)] font-medium hover:underline underline-offset-4 transition-colors"
                  >
                    MoneTrix.shop{" "}
                    <ArrowUpRight className="h-3 w-3 text-[var(--muted-foreground)]" />
                  </a>
                  <span className="block text-[11px] text-[var(--muted-foreground)]">
                    Digital Product Merchant SaaS
                  </span>
                </li>
                <li className="pt-1">
                  <a
                    href="https://temp.subsdrop.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--foreground)] font-medium hover:underline underline-offset-4 transition-colors"
                  >
                    temp.subsdrop.com{" "}
                    <ArrowUpRight className="h-3 w-3 text-[var(--muted-foreground)]" />
                  </a>
                  <span className="block text-[11px] text-[var(--muted-foreground)]">
                    Disposable Email Utility
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* External Channels */}
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]">
              Verified Profiles
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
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
              <a
                href="mailto:hello@iamabdullah.dev"
                aria-label="Direct Email"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--muted-foreground)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--foreground)]"
              >
                <Mail className="h-4 w-4" strokeWidth={1.75} />
              </a>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 border-t border-[var(--border)] pt-5 text-center text-[11px] text-[var(--muted-foreground)]">
          <div>© 2026 Abdullah Al Mamun. All rights reserved.</div>
        </div>
      </div>
    </footer>
  );
}
