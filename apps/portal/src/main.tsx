import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerLicense } from "@syncfusion/ej2-base";
import { configureAmplify } from "./amplify/configure";
import "./index.css";
import App from "./App.tsx";

configureAmplify();
registerLicense(import.meta.env.VITE_SYNCFUSION_LICENSE_KEY ?? "");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);