import '@fontsource/mitr/600.css';
import '@fontsource/ibm-plex-sans-thai-looped/500.css';
import './styles/base.css';
import './styles/cards.css';
import './styles/play.css';
import './styles/screens.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
