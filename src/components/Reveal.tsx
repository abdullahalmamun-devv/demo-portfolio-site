import { useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";

type RevealProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  delay?: number;
  y?: number;
};

type RevealPhase = "idle" | "in-view" | "hidden" | "revealed";

const REVEAL_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const REVEAL_DURATION_MS = 460;

export function Reveal({
  children,
  delay = 0,
  y = 12,
  className,
  style,
  onAnimationEnd,
  ...rest
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<RevealPhase>("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const rect = el.getBoundingClientRect();
    const isAboveViewport = rect.bottom <= 0;
    const isInViewport = rect.top < window.innerHeight && rect.bottom > 0;

    if (isAboveViewport) {
      return;
    }

    if (isInViewport) {
      setPhase("in-view");
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      return;
    }

    setPhase("hidden");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setPhase("revealed");
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: "0px 0px -24px 0px",
      },
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, []);

  const delayMs = Math.max(0, Math.round(delay * 1000));
  let motionStyle: (CSSProperties & { "--reveal-y"?: string }) | undefined;

  if (phase === "in-view") {
    motionStyle = {
      "--reveal-y": `${y}px`,
      animationName: "reveal-rise",
      animationDuration: `${REVEAL_DURATION_MS}ms`,
      animationTimingFunction: REVEAL_EASING,
      animationDelay: `${delayMs}ms`,
      animationFillMode: "both",
    };
  } else if (phase === "hidden") {
    motionStyle = {
      opacity: 0,
      transform: `translate3d(0, ${y}px, 0)`,
      willChange: "opacity, transform",
    };
  } else if (phase === "revealed") {
    motionStyle = {
      opacity: 1,
      transform: "translate3d(0, 0, 0)",
      transitionProperty: "opacity, transform",
      transitionDuration: `${REVEAL_DURATION_MS}ms`,
      transitionTimingFunction: REVEAL_EASING,
      transitionDelay: `${delayMs}ms`,
    };
  }

  return (
    <div
      ref={ref}
      className={className}
      style={motionStyle ? { ...style, ...motionStyle } : style}
      onAnimationEnd={(event) => {
        if (phase === "in-view" && event.target === event.currentTarget) {
          setPhase("idle");
        }
        onAnimationEnd?.(event);
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

export function StaggerGroup({
  children,
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode; className?: string }) {
  return (
    <div className={className} {...rest}>
      {children}
    </div>
  );
}

export function StaggerItem({
  children,
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode; className?: string }) {
  return (
    <Reveal className={className} {...rest}>
      {children}
    </Reveal>
  );
}
