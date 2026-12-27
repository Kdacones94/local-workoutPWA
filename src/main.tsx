import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPWASupport } from './lib/pwa';

// Capture beforeinstallprompt & register service worker before React mounts
initPWASupport();

createRoot(document.getElementById('root')!).render(<App />);
