import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthGate from './AuthGate.jsx';
import './styles.css';
createRoot(document.getElementById('root')).render(<React.StrictMode><AuthGate /></React.StrictMode>);
// Do not let a previous production worker serve cached HTML as a Vite module.
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  } else {
    window.addEventListener('load', async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map(registration => registration.unregister()));
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.filter(name => name.startsWith('otaku-world-')).map(name => caches.delete(name)));
    });
  }
}
