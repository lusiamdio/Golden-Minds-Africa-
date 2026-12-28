import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import { shadcn } from '@clerk/ui/themes';
import App from './App.tsx';
import './index.css';
import { registerServiceWorker } from './lib/registerSW';
import { clerkPublishableKey, isClerkConfigured } from './lib/clerkConfig';

registerServiceWorker();

const rootElement = document.getElementById('root')!;

createRoot(rootElement).render(
  isClerkConfigured ? (
    <ClerkProvider publishableKey={clerkPublishableKey} appearance={{ theme: shadcn }}>
      <App />
    </ClerkProvider>
  ) : (
    <App />
  )
);
