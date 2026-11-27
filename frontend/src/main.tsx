import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { AccessibilityProvider } from '@/accessibility/AccessibilityProvider';
import { App } from '@/App';
import '@/index.css';

// A static host such as GitHub Pages cannot rewrite deep links, so the build
// that targets a subpath uses hash routing. Vercel/Netlify keep clean URLs.
const useHashRouting = import.meta.env.VITE_ROUTER === 'hash';
const Router = useHashRouting ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <AccessibilityProvider>
        <App />
      </AccessibilityProvider>
    </Router>
  </React.StrictMode>,
);
