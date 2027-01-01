import { beforeEach, describe, expect, it, vi } from "vitest";

let systemDark = false;
let listeners: ((event: { matches: boolean }) => void)[] = [];

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  document.body.className = "";
  document.documentElement.removeAttribute("data-theme");
  systemDark = false;
  listeners = [];
  window.matchMedia = vi.fn().mockImplementation(() => ({
    get matches() {
      return systemDark;
    },
    addEventListener: (_: string, fn: (event: { matches: boolean }) => void) => listeners.push(fn),
    removeEventListener: vi.fn(),
  }));
});

describe("theme", () => {
  it("defaults to the operating system preference and follows changes", async () => {
    systemDark = true;
    const theme = await import("./theme");
    theme.initTheme();
    expect(theme.getTheme()).toBe("dark");
    expect(document.body.classList.contains("e-dark-mode")).toBe(true);
    expect(window.localStorage.getItem(theme.THEME_STORAGE_KEY)).toBeNull();

    systemDark = false;
    listeners.forEach((fn) => fn({ matches: false }));
    expect(theme.getTheme()).toBe("light");
    expect(document.body.classList.contains("e-dark-mode")).toBe(false);
  });

  it("saves an explicit choice and prefers it over the operating system", async () => {
    const theme = await import("./theme");
    theme.initTheme();
    theme.setTheme("dark");
    expect(window.localStorage.getItem(theme.THEME_STORAGE_KEY)).toBe("dark");
    listeners.forEach((fn) => fn({ matches: false }));
    expect(theme.getTheme()).toBe("dark");
    expect(theme.resolveInitialTheme()).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("ignores an invalid saved value", async () => {
    window.localStorage.setItem("aico.theme", "purple");
    systemDark = true;
    const theme = await import("./theme");
    expect(theme.resolveInitialTheme()).toBe("dark");
  });
});
