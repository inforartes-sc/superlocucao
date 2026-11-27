import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerServiceWorker } from './utils/pwa';

// Inicia o Service Worker para suporte PWA no celular e desktop
registerServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
