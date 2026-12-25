import '@letforge/kit/tokens.css';
import '@letforge/kit/base.css';
import './hub.css';
import { LetforgeProvider, ToastProvider } from '@letforge/kit/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LetforgeProvider storageKey="letforge-hub">
      <ToastProvider>
        <App />
      </ToastProvider>
    </LetforgeProvider>
  </StrictMode>,
);
