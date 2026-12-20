import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './metamask-fix'; // Prevent MetaMask connection errors
import App from './App';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<React.StrictMode><App /></React.StrictMode>);
