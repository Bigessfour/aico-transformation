import { useMemo } from "react";
import TicketKanban from "./components/TicketKanban";
import { StaffAuthProvider } from "./auth/StaffAuthContext";
import { StaffAuthGate } from "./auth/StaffAuthGate";
import { createDefaultTicketsDataSource } from "./tickets/dataSource";
import "./App.css";

export default function App() {
  const dataSource = useMemo(() => createDefaultTicketsDataSource(), []);

  return (
    <StaffAuthProvider>
    <div className="app-shell">
      <StaffAuthGate>
      <header className="app-header">
        <Brand />
        <nav aria-label="Primary">
          <a href="#board" className="nav-active">
            Tickets
          </a>
          <span className="nav-disabled" title="Features register here as leadership ships them">
            Features (soon)
          </span>
        </nav>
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
    </StaffAuthProvider>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-title">AICO Transformation Portal</span>
      <span className="brand-sub">CodeBuddy + Kanban · MVP shell</span>
    </div>
  );
}