import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { UIProvider } from './context/UIContext';
import { PlayerProvider } from './context/PlayerContext';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/player.css';
import './styles/pages.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <UIProvider>
        <PlayerProvider>
          <App />
        </PlayerProvider>
      </UIProvider>
    </AuthProvider>
  </React.StrictMode>,
);
