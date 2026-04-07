import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { Providers } from './components/general/providers';
import { platformName } from './lib/constants';
import { Helmet } from 'react-helmet-async';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Providers>
        <Helmet>
          <title>{platformName}</title>
        </Helmet>
        <App />
      </Providers>
    </BrowserRouter>
  </React.StrictMode>
);