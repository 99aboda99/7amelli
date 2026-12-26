import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { registerMobileBridge } from "./services/mobileBridge";
import { AppSettingsProvider } from "./i18n";
import { DownloadProvider } from "./context/DownloadContext";
import App from "./App";

registerMobileBridge();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppSettingsProvider>
      <DownloadProvider>
        <App />
      </DownloadProvider>
    </AppSettingsProvider>
  </StrictMode>,
);
