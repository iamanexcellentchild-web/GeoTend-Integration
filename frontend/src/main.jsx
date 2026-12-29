import '@fontsource-variable/plus-jakarta-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './app/App';
import { AuthProvider } from './app/AuthProvider';
import { removeLegacyData } from './lib/offlineStore';
import { queryClient } from './lib/useLoad';
import './index.css';

// Not needed for the first screen, so it downloads just after.
const Toaster = lazy(() => import('sonner').then((module) => ({ default: module.Toaster })));

if (import.meta.env.MODE === 'demo') await import('./demo');
removeLegacyData();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/service-worker.js').catch((error) => {
    console.warn('Offline support is unavailable:', error);
  });
}
// After a new release, an open tab may ask for a page file that is gone. Reload
// once to get the new list; if that did not help, the error page is shown.
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('geotend-reloaded'));
  if (!navigator.onLine || Date.now() - last < 30_000) return;
  sessionStorage.setItem('geotend-reloaded', Date.now());
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
      <Suspense><Toaster position="top-center" offset={76} mobileOffset={68} richColors /></Suspense>
    </QueryClientProvider>
  </React.StrictMode>,
);
