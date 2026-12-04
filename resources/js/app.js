import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App.jsx';
import './App.css';

createRoot(document.getElementById('app')).render(
    createElement(
        StrictMode,
        null,
        createElement(HashRouter, null, createElement(App)),
    ),
);
