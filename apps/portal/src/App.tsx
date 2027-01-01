import { useMemo } from "react";
import TicketKanban from "./components/TicketKanban";
import { StaffAuthProvider, useStaffAuth } from "./auth/StaffAuthContext";
import { StaffAuthGate, StaffSessionControls } from "./auth/StaffAuthGate";
import { createDefaultTicketsDataSource } from "./tickets/dataSource";
import ThemeToggle from "./components/ThemeToggle";
import "./App.css";

export default function App() {
  return (
    <StaffAuthProvider>
      <PortalApp />
    </StaffAuthProvider>
  );
}

function PortalApp() {
  const { getAuthHeaders } = useStaffAuth();
  const dataSource = useMemo(() => createDefaultTicketsDataSource(getAuthHeaders), [getAuthHeaders]);

  return (
    <div className="app-shell">
      <StaffAuthGate>
      <header className="app-header">
        <Brand />
        <div className="app-header-end">
          <nav aria-label="Primary">
            <a href="#board" className="nav-active" aria-current="page">
              Tickets
            </a>
          </nav>
          <ThemeToggle />
          <StaffSessionControls />
        </div>
      </header>
      <main id="board" className="app-main">
        <TicketKanban dataSource={dataSource} />
      </main>
      <footer className="app-footer">
        Personal transformation project · Tickets from GitHub Issues (#9) · See{" "}
        <a href="https://github.com/codeplatoon-devops/aico-transformation/blob/main/docs/getting-started-github-project.md">
          GitHub Project setup
        </a>
      </footer>
      </StaffAuthGate>
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">✦</span>
      <span className="brand-text">
        <span className="brand-title">AICO Transformation Portal</span>
        <span className="brand-sub">Ticket board + CodeBuddy</span>
      </span>
    </div>
  );
}