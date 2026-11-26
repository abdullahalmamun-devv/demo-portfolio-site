import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "iamabdullah-theme";
export const THEME_SYNC_EVENT = "iamabdullah-theme-sync";

const LIGHT_THEME_COLOR = "#f6f4ef";
const DARK_THEME_COLOR = "#111110";

export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}")==="dark"?"dark":"light";var r=document.documentElement;r.classList.toggle("dark",t==="dark");r.style.colorScheme=t;var m=document.querySelector('meta[name="theme-color"]');if(m){m.setAttribute("content",t==="dark"?"${DARK_THEME_COLOR}":"${LIGHT_THEME_COLOR}");}}catch(e){}})();`;

interface ThemeContextValue {
  theme: Theme;
  setTheme: (next: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return document.documentElement.classList.contains("dark") ? "dark" : "light";
  }
}

function applyThemeToDocument(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }
}

function persistTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write failures in privacy-restricted browsing modes
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [hydrated, setHydrated] = useState(false);
  const themeRef = useRef<Theme>("light");

  useEffect(() => {
    const initial = readStoredTheme();
    themeRef.current = initial;
    setThemeState(initial);
    setHydrated(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        const synced: Theme = event.newValue === "dark" ? "dark" : "light";
        themeRef.current = synced;
        setThemeState(synced);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    themeRef.current = theme;
    if (!hydrated) return;
    applyThemeToDocument(theme);
    persistTheme(theme);
  }, [theme, hydrated]);

  const setTheme = useCallback((next: Theme) => {
    themeRef.current = next;
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = themeRef.current === "dark" ? "light" : "dark";
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (typeof document.startViewTransition !== "function" || prefersReducedMotion) {
      themeRef.current = next;
      applyThemeToDocument(next);
      persistTheme(next);
      setThemeState(next);
      return;
    }

    const root = document.documentElement;
    root.setAttribute("data-theme-transitioning", "true");

    const transition = document.startViewTransition(() => {
      themeRef.current = next;
      applyThemeToDocument(next);
      persistTheme(next);
      flushSync(() => {
        setThemeState(next);
      });
      // Repaint living Canvas synchronously so the GPU snapshot switches in one atomic frame
      window.dispatchEvent(new CustomEvent<Theme>(THEME_SYNC_EVENT, { detail: next }));
    });

    transition.finished
      .catch(() => {
        // Ignore if interrupted by rapid consecutive clicks
      })
      .finally(() => {
        root.removeAttribute("data-theme-transitioning");
      });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
