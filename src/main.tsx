import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./index.css";
// Monochrome design system loads AFTER index.css so the new token-driven
// classes take precedence over the legacy stylesheet during migration.
import "./styles/design-tokens.css";
import "./styles/foundations.css";
import "./styles/components.css";
import "./styles/workspace.css";
import { initializeTheme } from "./theme";

initializeTheme();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
