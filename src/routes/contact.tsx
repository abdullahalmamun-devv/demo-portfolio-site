import { useState, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Github,
  Linkedin,
  Mail,
  Send,
  Check,
  ChevronDown,
  Copy,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { SectionHeader } from "../components/SectionHeader";
import { Reveal } from "../components/Reveal";
import { PixelCorners } from "../components/PixelMonogram";
import { ContactSkeleton } from "../components/PageSkeletons";
import { cn } from "@/lib/utils";
import { absUrl } from "../lib/seo";
import { contactSchema, submitContactForm, type ContactFormValues } from "../functions/contact";

export const Route = createFileRoute("/contact")({
  head: () => {
    const contactUrl = absUrl("/contact");
    const homeUrl = absUrl("/");
    const ogImageUrl = absUrl("/og-image.png");

    return {
      meta: [
        { title: "Direct Contact & Collaboration — Abdullah Al Mamun" },
        {
          name: "description",
          content:
            "Connect with Abdullah Al Mamun for technical architecture advisory, payment gateway integration, and venture collaboration. Direct email: hello@iamabdullah.dev.",
        },
        { property: "og:title", content: "Direct Contact & Collaboration — Abdullah Al Mamun" },
        {
          property: "og:description",
          content:
            "Direct communication channel for senior engineering advisory, architecture, and partnerships.",
        },
        { property: "og:url", content: contactUrl },
        { property: "og:locale", content: "en_US" },
        { property: "og:image", content: ogImageUrl },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: "Direct Contact & Collaboration — Abdullah Al Mamun" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "Direct Contact & Collaboration — Abdullah Al Mamun" },
        {
          name: "twitter:description",
          content:
            "Direct communication channel for senior engineering advisory, architecture, and partnerships.",
        },
        { name: "twitter:image", content: ogImageUrl },
      ],
      links: [{ rel: "canonical", href: contactUrl }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify([
            {
              "@context": "https://schema.org",
              "@type": "ContactPage",
              name: "Contact Abdullah Al Mamun",
              description:
                "Direct communication channel for senior engineering advisory, architecture, and partnerships.",
              url: contactUrl,
            },
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: homeUrl },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Contact",
                  item: contactUrl,
                },
              ],
            },
          ]),
        },
      ],
    };
  },
  pendingComponent: ContactSkeleton,
  component: ContactPage,
});

const INQUIRY_OPTIONS = [
  {
    value: "Remote Senior Engineering Role (Global/US/EU)",
    label: "Remote Senior Engineering Role (Global / US / EU)",
    desc: "Principal, staff, or high-level full-time roles",
  },
  {
    value: "High-Ticket Custom AI Automation (QuickMation)",
    label: "High-Ticket Custom AI Automation (QuickMation)",
    desc: "Autonomous workflow pipelines & enterprise AI systems",
  },
  {
    value: "Technical Advisory / Systems Architecture",
    label: "High-Performance Architecture & Advisory",
    desc: "Scalability audits, backend systems & advisory",
  },
  {
    value: "FinTech & Payment Rails",
    label: "FinTech & Dual-Rail Payment Integration",
    desc: "Cross-border & local bKash/Nagad/Stripe engines",
  },
  {
    value: "SubsDrop / MoneTrix Partnership",
    label: "SubsDrop / MoneTrix Platform Collaboration",
    desc: "Venture incubation, co-founding & growth",
  },
  {
    value: "General Conversation",
    label: "General Engineering Inquiry",
    desc: "Technical consultation & strategic discussion",
  },
] as const;

const DEFAULT_INQUIRY_INDEX = 2;
const LISTBOX_ID = "projectType-listbox";

function ContactPage() {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(DEFAULT_INQUIRY_INDEX);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      projectType: INQUIRY_OPTIONS[DEFAULT_INQUIRY_INDEX].value,
    },
  });

  const selectedProjectType = watch("projectType");
  const selectedIndex = Math.max(
    0,
    INQUIRY_OPTIONS.findIndex((opt) => opt.value === selectedProjectType),
  );
  const activeOption = INQUIRY_OPTIONS[selectedIndex] ?? INQUIRY_OPTIONS[DEFAULT_INQUIRY_INDEX];

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current !== null) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [isDropdownOpen]);

  useEffect(() => {
    if (!isDropdownOpen) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: "nearest" });
  }, [isDropdownOpen, highlightedIndex]);

  const openDropdown = (initialIndex = selectedIndex) => {
    setHighlightedIndex(initialIndex);
    setIsDropdownOpen(true);
  };

  const closeDropdown = (restoreFocus = false) => {
    setIsDropdownOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const selectOption = (index: number) => {
    const option = INQUIRY_OPTIONS[index];
    if (!option) return;
    setValue("projectType", option.value, { shouldValidate: true });
    setHighlightedIndex(index);
    closeDropdown(true);
  };

  const handleDropdownKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    const optionCount = INQUIRY_OPTIONS.length;

    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        if (!isDropdownOpen) {
          openDropdown(selectedIndex);
        } else {
          setHighlightedIndex((prev) => (prev + 1) % optionCount);
        }
        break;
      }
      case "ArrowUp": {
        e.preventDefault();
        if (!isDropdownOpen) {
          openDropdown(selectedIndex);
        } else {
          setHighlightedIndex((prev) => (prev - 1 + optionCount) % optionCount);
        }
        break;
      }
      case "Home": {
        e.preventDefault();
        if (!isDropdownOpen) {
          openDropdown(0);
        } else {
          setHighlightedIndex(0);
        }
        break;
      }
      case "End": {
        e.preventDefault();
        if (!isDropdownOpen) {
          openDropdown(optionCount - 1);
        } else {
          setHighlightedIndex(optionCount - 1);
        }
        break;
      }
      case "Enter":
      case " ": {
        e.preventDefault();
        if (!isDropdownOpen) {
          openDropdown(selectedIndex);
        } else {
          selectOption(highlightedIndex);
        }
        break;
      }
      case "Escape": {
        if (isDropdownOpen) {
          e.preventDefault();
          closeDropdown(true);
        }
        break;
      }
      case "Tab": {
        if (isDropdownOpen) {
          setIsDropdownOpen(false);
        }
        break;
      }
      default:
        break;
    }
  };

  const onSubmit = async (data: ContactFormValues) => {
    try {
      const result = await submitContactForm({ data });

      if (result.ok) {
        toast.success("Message received. I will respond to your email within 24 hours.");
        reset();
        setHighlightedIndex(DEFAULT_INQUIRY_INDEX);
        setIsDropdownOpen(false);
      } else {
        toast.error(
          result.error || "Failed to send message. Please email hello@iamabdullah.dev directly.",
        );
      }
    } catch (error) {
      console.error("Submission error:", error);
      toast.error(
        "Network error while sending message. Please email hello@iamabdullah.dev directly.",
      );
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText("hello@iamabdullah.dev");
      setCopiedEmail(true);
      toast.info("Email copied to clipboard: hello@iamabdullah.dev");

      if (copyTimeoutRef.current !== null) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => {
        setCopiedEmail(false);
        copyTimeoutRef.current = null;
      }, 2500);
    } catch {
      toast.error("Could not copy automatically. Email: hello@iamabdullah.dev");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-12">
      <SectionHeader
        eyebrow="Initiate Contact"
        title="Direct Line for High-Impact Collaboration"
        description="Whether you are architecting a high-throughput backend system, expanding payment infrastructure in South Asia, or exploring venture partnerships."
      />

      <div className="mt-6 sm:mt-8 grid gap-6 lg:grid-cols-12">
        {/* Contact Form */}
        <div className="lg:col-span-7">
          <Reveal>
            <div className="paper-card relative rounded-2xl p-5 sm:p-7">
              <PixelCorners inset="10px" />
              <h2 className="text-lg font-bold text-[var(--foreground)]">Send a Direct Inquiry</h2>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Messages route directly to my personal inbox at{" "}
                <span className="font-mono text-[var(--foreground)]">hello@iamabdullah.dev</span>.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-3.5" noValidate>
                <div>
                  <label
                    htmlFor="name"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[var(--foreground-secondary)]"
                  >
                    Your Name / Organization
                  </label>
                  <input
                    id="name"
                    {...register("name")}
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none transition-colors focus:border-[var(--accent-blue)] focus:bg-[var(--surface)]"
                    placeholder="Alex Morgan (e.g. Acme Tech)"
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-[var(--status-danger)]">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[var(--foreground-secondary)]"
                  >
                    Business Email Address
                  </label>
                  <input
                    id="email"
                    type="email"
                    {...register("email")}
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none transition-colors focus:border-[var(--accent-blue)] focus:bg-[var(--surface)]"
                    placeholder="alex@company.com"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[var(--status-danger)]">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div
                  className="relative w-full"
                  ref={dropdownRef}
                  onKeyDown={handleDropdownKeyDown}
                >
                  <label
                    id="projectType-label"
                    htmlFor="projectType"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[var(--foreground-secondary)]"
                  >
                    Nature of Inquiry
                  </label>

                  {/* Custom Mobile-Constrained Trigger */}
                  <button
                    ref={triggerRef}
                    type="button"
                    id="projectType"
                    role="combobox"
                    aria-haspopup="listbox"
                    aria-expanded={isDropdownOpen}
                    aria-controls={LISTBOX_ID}
                    aria-labelledby="projectType-label projectType"
                    aria-activedescendant={
                      isDropdownOpen ? `projectType-option-${highlightedIndex}` : undefined
                    }
                    onClick={() => {
                      if (isDropdownOpen) {
                        closeDropdown(false);
                      } else {
                        openDropdown(selectedIndex);
                      }
                    }}
                    className={cn(
                      "mt-1.5 flex w-full items-center justify-between rounded-lg border bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--foreground)] transition-all focus:outline-none focus-visible:border-[var(--accent-blue)] focus-visible:bg-[var(--surface)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]/20",
                      isDropdownOpen
                        ? "border-[var(--accent-blue)] bg-[var(--surface)] ring-2 ring-[var(--ring)]/20"
                        : "border-[var(--border)] hover:border-[var(--border-strong)]",
                    )}
                  >
                    <span className="truncate text-left font-medium text-[var(--foreground)] pr-2">
                      {activeOption.label}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-[var(--muted-foreground)] transition-transform duration-200",
                        isDropdownOpen && "rotate-180 text-[var(--accent-blue)]",
                      )}
                    />
                  </button>

                  {/* Hidden input for react-hook-form */}
                  <input type="hidden" {...register("projectType")} />

                  {/* Custom Dropdown Menu: Strictly fits inside the container width */}
                  {isDropdownOpen && (
                    <div
                      id={LISTBOX_ID}
                      role="listbox"
                      aria-labelledby="projectType-label"
                      className="absolute left-0 right-0 z-30 mt-1.5 max-h-72 w-full overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1.5 shadow-xl"
                    >
                      <div className="space-y-1">
                        {INQUIRY_OPTIONS.map((opt, index) => {
                          const isSelected = selectedProjectType === opt.value;
                          const isHighlighted = highlightedIndex === index;
                          return (
                            <button
                              key={opt.value}
                              ref={(el) => {
                                optionRefs.current[index] = el;
                              }}
                              id={`projectType-option-${index}`}
                              type="button"
                              role="option"
                              tabIndex={-1}
                              aria-selected={isSelected}
                              onMouseEnter={() => setHighlightedIndex(index)}
                              onClick={() => selectOption(index)}
                              className={cn(
                                "group flex w-full items-start justify-between rounded-lg p-2.5 text-left transition-colors",
                                isSelected
                                  ? "bg-[var(--accent-blue-soft)] text-[var(--foreground)]"
                                  : isHighlighted
                                    ? "bg-[var(--surface-subtle)] text-[var(--foreground)]"
                                    : "text-[var(--foreground-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--foreground)]",
                                isHighlighted &&
                                  isSelected &&
                                  "ring-1 ring-[var(--accent-blue)]/40",
                              )}
                            >
                              <div className="min-w-0 pr-2">
                                <p
                                  className={cn(
                                    "text-xs leading-snug whitespace-normal break-words",
                                    isSelected
                                      ? "text-[var(--accent-blue)] font-semibold"
                                      : "font-medium text-[var(--foreground)]",
                                  )}
                                >
                                  {opt.label}
                                </p>
                                <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)] whitespace-normal leading-tight">
                                  {opt.desc}
                                </p>
                              </div>
                              {isSelected && (
                                <Check className="h-4 w-4 shrink-0 text-[var(--accent-blue)] mt-0.5" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {errors.projectType && (
                    <p className="mt-1 text-xs text-[var(--status-danger)]">
                      {errors.projectType.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="message"
                    className="block font-mono text-[11px] uppercase tracking-wider text-[var(--foreground-secondary)]"
                  >
                    Inquiry Details
                  </label>
                  <textarea
                    id="message"
                    rows={4}
                    {...register("message")}
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none transition-colors focus:border-[var(--accent-blue)] focus:bg-[var(--surface)] resize-none"
                    placeholder="Outline your architecture scope, scale requirements, or venture partnership..."
                  />
                  {errors.message && (
                    <p className="mt-1 text-xs text-[var(--status-danger)]">
                      {errors.message.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {isSubmitting ? "Sending..." : "Send Direct Message"}
                </button>
              </form>
            </div>
          </Reveal>
        </div>

        {/* Sidebar Information */}
        <div className="lg:col-span-5 space-y-4">
          <Reveal delay={0.1}>
            <div className="paper-card relative rounded-2xl p-5 sm:p-7">
              <PixelCorners inset="10px" />
              <h3 className="text-base font-bold text-[var(--foreground)]">Direct Coordinates</h3>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Verified communication channels:
              </p>

              <div className="mt-4 space-y-2.5">
                {/* One click email copy */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--accent-blue)]">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--foreground)]">
                        Verified Email
                      </div>
                      <div className="font-mono text-xs text-[var(--foreground-secondary)] truncate">
                        hello@iamabdullah.dev
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={copyEmail}
                    className="self-start sm:self-auto flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-mono font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    {copiedEmail ? (
                      <Check className="h-3 w-3 text-[var(--status-emerald)]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedEmail ? "Copied" : "Copy"}
                  </button>
                </div>

                {/* GitHub */}
                <a
                  href="https://github.com/abdullahalmamun-devv"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]">
                      <Github className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[var(--foreground)]">GitHub</div>
                      <div className="font-mono text-xs text-[var(--muted-foreground)]">
                        @abdullahalmamun-devv
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[var(--muted-foreground)]" />
                </a>

                {/* LinkedIn */}
                <a
                  href="https://www.linkedin.com/in/abdullah-al-mamun-b07295329/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--accent-blue)]">
                      <Linkedin className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[var(--foreground)]">LinkedIn</div>
                      <div className="text-xs text-[var(--muted-foreground)]">
                        Abdullah Al Mamun
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[var(--muted-foreground)]" />
                </a>
              </div>

              {/* Timezone & Availability Card */}
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[var(--muted-foreground)]" />
                  <span className="font-mono text-xs font-semibold uppercase text-[var(--foreground)]">
                    Location &amp; Response Window
                  </span>
                </div>
                <div className="mt-2 text-xs text-[var(--foreground-secondary)] leading-relaxed">
                  Active from{" "}
                  <strong className="text-[var(--foreground)]">
                    Dhaka &amp; Chapainawabganj, Bangladesh (Asia/Dhaka, UTC+6)
                  </strong>
                  . Experienced collaborating with global teams across US, Europe, and Asia.
                </div>
                <div className="mt-3 flex items-center gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
                  <span className="flex h-2 w-2 rounded-full bg-[var(--status-live)]" />
                  Response guaranteed within 24 hours.
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
