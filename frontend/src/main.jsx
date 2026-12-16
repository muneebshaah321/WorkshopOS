import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ToastHost, ConfirmHost } from "./ui/kit";
import { ThemeProvider } from "./ThemeContext";
import "@fontsource-variable/inter";
import "./styles.css";
import "./polish.css";
import "./ui/tokens.css";
import "./ui/ui.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <App />
        <ToastHost />
        <ConfirmHost />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
