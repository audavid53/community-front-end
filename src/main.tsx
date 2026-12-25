import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

// The 3D game is the main game. The earlier 2D version stays reachable at /?classic.
const params = new URLSearchParams(location.search);
const Game = params.has('classic') ? lazy(() => import('./App')) : lazy(() => import('./g3/ui/Game3D'));
createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={<div className="loading"><div className="spinner" />Loading...</div>}><Game /></Suspense></StrictMode>);
