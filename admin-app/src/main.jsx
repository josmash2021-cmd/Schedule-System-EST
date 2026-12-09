import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import './styles.css';
import './noZoom.js';
import { AuthProvider } from './auth.jsx';
import App from './App.jsx';

// Manifiesto para instalar el panel como app (lo sirve el servidor en
// /x/<slug>/app.webmanifest: lleva el slug, por eso no es un archivo fijo).
// Solo en el panel publicado; en las pruebas locales (/x/static/) no.
if (location.pathname.startsWith('/x/') && !location.pathname.startsWith('/x/static')) {
  const l = document.createElement('link');
  l.rel = 'manifest';
  l.href = location.pathname.replace(/\/+$/, '') + '/app.webmanifest';
  document.head.appendChild(l);
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
);
