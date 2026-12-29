import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerServiceWorker } from './lib/registerSW';

registerServiceWorker();

const rootElement = document.getElementById('root')!;

createRoot(rootElement).render(<App />);
