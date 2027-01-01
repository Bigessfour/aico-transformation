export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "aico.theme";

const listeners = new Set<() => void>();
let unsavedChoice = false;

function isTheme(value: string | null): value is Theme {
  return value === "light" || value === "dark";
}

export function readSavedTheme(): Theme | null {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(saved) ? saved : null;
  } catch {
    return null;
  }
}

function systemQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
}

export function resolveInitialTheme(): Theme {
  return readSavedTheme() ?? (systemQuery()?.matches ? "dark" : "light");
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  // Syncfusion Tailwind3 switches its built-in light and dark tokens with this body class.
  document.body?.classList.toggle("e-dark-mode", theme === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0b1120" : "#f5f6f8");
  listeners.forEach((listener) => listener());
}

export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    unsavedChoice = false;
  } catch {
    // Keep the choice for this visit when storage is unavailable.
    unsavedChoice = true;
  }
  applyTheme(theme);
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let stopWatching: (() => void) | null = null;

export function initTheme(): void {
  applyTheme(resolveInitialTheme());
  if (stopWatching) return;
  const query = systemQuery();
  const onSystemChange = () => {
    if (!unsavedChoice && !readSavedTheme()) applyTheme(resolveInitialTheme());
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) applyTheme(resolveInitialTheme());
  };
  query?.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorage);
  stopWatching = () => {
    query?.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
  };
}

