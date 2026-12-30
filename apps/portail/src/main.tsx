import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { Hub } from './hub/Hub';
import { hub } from './hub/auth';
import { isAppliMere, isDesktop } from './platform';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Le logiciel dIAy ouvre directement dIAy ; le site et l'appli mère passent par « Nido ». */}
    {isDesktop && !isAppliMere ? <App /> : <Hub />}
  </StrictMode>,
);

// Visite de l'accueil : le serveur note l'adresse IP si elle n'est pas connue, pour l'alerte de la console admin.
if (!isDesktop || isAppliMere) void hub().rpc('portail_visite').then(() => {}, () => {});

// Version navigateur et appli mère : reste utilisable sans réseau. Inutile dans le logiciel dIAy.
if ('serviceWorker' in navigator && import.meta.env.PROD && (!isDesktop || isAppliMere)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
