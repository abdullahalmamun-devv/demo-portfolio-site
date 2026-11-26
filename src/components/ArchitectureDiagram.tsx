import { useState, useRef, useEffect, useCallback } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";

type ArchitectureTab = "caching" | "security" | "tracking";

const TABS: { id: ArchitectureTab; label: string }[] = [
  { id: "caching", label: "Redis Caching" },
  { id: "security", label: "VPC & Payment Proxy" },
  { id: "tracking", label: "Meta CAPI & sGTM" },
];

const CACHING_STEPS = [
  {
    title: "1. Edge Ingress",
    desc: "Cloudflare Edge terminates SSL, applies DDoS rate-limiting and checks HTTP edge cache.",
    badge: "Edge ~8ms",
  },
  {
    title: "2. Nginx Reverse Proxy",
    desc: "Static file cache, gzip/brotli compression, and upstream load-balancer across Node.js cluster.",
    badge: "Nginx ~3ms",
  },
  {
    title: "3. Tiered Redis L1/L2",
    desc: "In-memory LRU cache with write-through invalidation & request coalescing (prevents stampedes).",
    badge: "Cache Hit <2ms",
  },
  {
    title: "4. MongoDB Replica Set",
    desc: "Fallback query on cache-miss with read-preference to secondary replicas, writes with journal ack.",
    badge: "DB Fallback ~22ms",
  },
];

const SECURITY_STEPS = [
  {
    title: "1. Client Checkout Session",
    desc: "Client initiates order; payment payload is signed with HMAC-SHA256. Raw secrets never exposed to browser.",
    badge: "Signed Token",
  },
  {
    title: "2. Dedicated Payment Proxy",
    desc: "Isolates gateway communication. Replay protection lock in Redis; validates payload before dispatching to upstream.",
    badge: "Proxy Gateway",
  },
  {
    title: "3. UFW IP Whitelist Barrier",
    desc: "Database port (27017) dropped for all public traffic. Only dedicated application proxy static IP allowed.",
    badge: "Private VPC",
  },
  {
    title: "4. Isolated MongoDB Network",
    desc: "Database runs on non-public subnet. Inbound webhooks verified by proxy before atomic transaction commits.",
    badge: "Zero Exposure",
  },
];

const TRACKING_STEPS = [
  {
    title: "1. Client E-Commerce Action",
    desc: "User initiates 'Purchase' or 'Add to Cart'. Custom DataLayer generates deterministic unique event_id hash.",
    badge: "event_id Hash",
  },
  {
    title: "2. Dual-Stream Ingestion",
    desc: "Event fires to Browser Pixel for immediate context AND dispatches to Server-Side GTM container (sGTM).",
    badge: "Dual-Stream",
  },
  {
    title: "3. Server-to-Server Meta CAPI",
    desc: "sGTM container (Stape) sends authenticated payload directly to Meta Conversions API, bypassing ad-blockers.",
    badge: "Direct S2S",
  },
  {
    title: "4. Real-Time Deduplication",
    desc: "Meta matches incoming event_id from browser & server, deduplicating with 100% accuracy without double counting.",
    badge: "Deduplicated",
  },
];

const TAB_TITLES: Record<ArchitectureTab, string> = {
  caching: "High-Throughput Caching Fabric (Redis L1/L2)",
  security: "MoneTrix Isolated VPC Database & Payment Proxy Architecture",
  tracking: "Server-Side Tracking (sGTM) & Meta CAPI Deduplication Engine",
};

export function ArchitectureDiagram() {
  const [activeTab, setActiveTab] = useState<ArchitectureTab>("caching");
  const [simulatedStep, setSimulatedStep] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopSimulation = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsSimulating(false);
  }, []);

  useEffect(() => {
    return () => {
      stopSimulation();
    };
  }, [stopSimulation]);

  const handleTabChange = (tab: ArchitectureTab) => {
    stopSimulation();
    setActiveTab(tab);
    setSimulatedStep(0);
  };

  const runSimulation = () => {
    if (isSimulating) return;
    stopSimulation();
    setIsSimulating(true);
    let currentStep = 1;
    setSimulatedStep(currentStep);

    intervalRef.current = setInterval(() => {
      currentStep += 1;
      setSimulatedStep(currentStep);
      if (currentStep >= 4) {
        stopSimulation();
      }
    }, 600);
  };

  const steps =
    activeTab === "caching"
      ? CACHING_STEPS
      : activeTab === "security"
        ? SECURITY_STEPS
        : TRACKING_STEPS;

  return (
    <div className="paper-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6 lg:p-8">
      {/* Header Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-live)]" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--muted-foreground)]">
              Interactive System Topology
            </span>
          </div>
          <h3 className="mt-1.5 text-base sm:text-lg font-semibold text-[var(--foreground)]">
            {TAB_TITLES[activeTab]}
          </h3>
        </div>

        {/* Tab switchers & Trace button */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Architecture topology views"
            className="flex overflow-x-auto no-scrollbar rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-1 gap-1"
          >
            {TABS.map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`arch-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="architecture-pipeline-panel"
                  onClick={() => handleTabChange(tab.id)}
                  className={`rounded-md px-2.5 py-1.5 sm:px-3 text-[11px] sm:text-xs transition-colors shrink-0 ${
                    isSelected
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)] font-medium"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={runSimulation}
            disabled={isSimulating}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--foreground)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)] disabled:opacity-50 shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSimulating ? "animate-spin text-[var(--accent-blue)]" : ""}`}
            />
            {isSimulating ? "Tracing..." : "Trace Request"}
          </button>
        </div>
      </div>

      {/* Grid Pipeline */}
      <div
        id="architecture-pipeline-panel"
        role="tabpanel"
        aria-labelledby={`arch-tab-${activeTab}`}
        className="mt-6 grid gap-3.5 md:grid-cols-4"
      >
        {steps.map((s, idx) => {
          const stepNum = idx + 1;
          const isHighlighted = simulatedStep >= stepNum;
          return (
            <div
              key={s.title}
              className={`relative flex flex-col justify-between rounded-lg border p-4 transition-colors duration-200 ${
                isHighlighted
                  ? "border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]"
                  : "border-[var(--border)] bg-[var(--surface-subtle)]/70"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                    Step 0{stepNum}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      isHighlighted
                        ? "border border-[var(--accent-blue)]/30 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]"
                        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)]"
                    }`}
                  >
                    {s.badge}
                  </span>
                </div>
                <h4 className="mt-2.5 text-sm font-semibold text-[var(--foreground)]">{s.title}</h4>
                <p className="mt-2 text-xs leading-relaxed text-[var(--foreground-secondary)]">
                  {s.desc}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-[11px]">
                <span className="text-[var(--muted-foreground)] font-mono">Enforcement</span>
                <span className="flex items-center gap-1 font-mono text-[var(--status-emerald)]">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Real telemetry strip */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-3 text-[11px] sm:text-xs text-[var(--muted-foreground)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 tabular-nums">
          {activeTab === "caching" && (
            <>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  P99 Read Latency:
                </strong>{" "}
                ~22ms
              </span>
              <span className="hidden sm:inline text-[var(--border-strong)]">|</span>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  Cache Hit Ratio:
                </strong>{" "}
                96.2%
              </span>
              <span className="hidden sm:inline text-[var(--border-strong)]">|</span>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  Coalescing Lock:
                </strong>{" "}
                Singleflight
              </span>
            </>
          )}
          {activeTab === "security" && (
            <>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  DB Exposure:
                </strong>{" "}
                Private Subnet (0.0.0.0 Closed)
              </span>
              <span className="hidden sm:inline text-[var(--border-strong)]">|</span>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  Firewall:
                </strong>{" "}
                UFW App IP Whitelist
              </span>
              <span className="hidden sm:inline text-[var(--border-strong)]">|</span>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  Payment Proxy:
                </strong>{" "}
                HMAC Signed Gateways
              </span>
            </>
          )}
          {activeTab === "tracking" && (
            <>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  Tracking Mechanism:
                </strong>{" "}
                Server-Side GTM + Stape
              </span>
              <span className="hidden sm:inline text-[var(--border-strong)]">|</span>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  Attribution Accuracy:
                </strong>{" "}
                100% (iOS Bypassed)
              </span>
              <span className="hidden sm:inline text-[var(--border-strong)]">|</span>
              <span>
                <strong className="text-[var(--foreground)] font-mono font-medium">
                  Deduplication:
                </strong>{" "}
                Unique event_id
              </span>
            </>
          )}
        </div>
        <div className="font-mono text-[11px] text-[var(--muted-foreground)]">
          Infra: Linux VPS / Docker / PM2
        </div>
      </div>
    </div>
  );
}
