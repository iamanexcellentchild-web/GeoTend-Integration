import React, { useCallback, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './app/App';
import { AuthProvider } from './app/AuthProvider';
import SplashScreen from './components/SplashScreen';
import { OfflineProvider } from './lib/OfflineProvider';
import { removeLegacyData } from './lib/offlineStore';
import './index.css';

removeLegacyData();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/service-worker.js').catch((error) => {
    console.warn('Offline support is unavailable:', error);
  });
}

function Root() {
  const [splashDone, setSplashDone] = useState(false);
  const finishSplash = useCallback(() => setSplashDone(true), []);
  return (
    <>
      {!splashDone && <SplashScreen onComplete={finishSplash} />}
      {splashDone && <App />}
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <OfflineProvider>
        <AuthProvider>
          <Root />
        </AuthProvider>
      </OfflineProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
