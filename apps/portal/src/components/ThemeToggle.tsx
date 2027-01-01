import { useSyncExternalStore } from "react";
import { SwitchComponent } from "@syncfusion/ej2-react-buttons";
import { getTheme, setTheme, subscribeTheme } from "../theme/theme";
import "../theme/ThemeToggle.css";

const htmlAttributes = { "aria-label": "Dark mode" };

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "light" as const);
  return (
    <div className="theme-toggle">
      <svg className="theme-toggle-sun" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </svg>
      <SwitchComponent
        id="aico-theme-switch"
        checked={theme === "dark"}
        htmlAttributes={htmlAttributes}
        change={(args: { checked?: boolean }) => setTheme(args.checked ? "dark" : "light")}
      />
      <svg className="theme-toggle-moon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
      <span className="theme-toggle-label" aria-hidden="true" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
        Dark mode
      </span>
    </div>
  );
}

