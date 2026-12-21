import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { installDataLayerObserver } from './consent/dataLayerLog';
import { ConsentProvider } from './consent/ConsentContext';
import App from './App';
import '@fontsource-variable/schibsted-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './index.css';

// Start observing dataLayer pushes before any consent updates are emitted.
installDataLayerObserver();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConsentProvider>
      <App />
    </ConsentProvider>
  </StrictMode>
);
