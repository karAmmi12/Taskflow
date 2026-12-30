import '@fontsource-variable/bricolage-grotesque/opsz.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Restes de l'ancienne session, qui était lisible par la page.
['token', 'user', 'darkMode'].forEach((key) => localStorage.removeItem(key));

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
