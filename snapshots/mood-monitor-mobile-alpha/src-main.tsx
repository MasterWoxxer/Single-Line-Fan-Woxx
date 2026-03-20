

import React from 'react';
import ReactDOM from 'react-dom/client';
import Dashboard from './Dashboard';

function App() {
  return <Dashboard />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
