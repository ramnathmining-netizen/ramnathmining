import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import './index.css';

// EMERGENCY UNLOCK SCRIPT: Forces mouse interaction at the browser level
if (typeof window !== 'undefined') {
  const style = document.createElement('style');
  style.innerHTML = `
    * { pointer-events: auto !important; user-select: auto !important; }
    html, body, #root { height: 100vh !important; width: 100vw !important; overflow: auto !important; }
  `;
  document.head.appendChild(style);
}

const rootElement = document.getElementById("root");
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(<App />);
}