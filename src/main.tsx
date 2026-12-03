import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles/global.css';
import Nearby from './pages/Nearby';
import RangeDetail from './pages/RangeDetail';
import Trips from './pages/Trips';
import TripRanges from './pages/TripRanges';
import Places from './pages/Places';
import Saved from './pages/Saved';
import Welcome from './pages/Welcome';
import { useSettings } from './lib/store';

/** First visit goes to the welcome screen; after that, straight to Nearby. */
function Home() {
  const [settings] = useSettings();
  return settings.welcomed ? <Nearby /> : <Navigate to="/welcome" replace />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/range/:id" element={<RangeDetail />} />
        <Route path="/trips" element={<Trips />} />
        <Route path="/trips/:id" element={<TripRanges />} />
        <Route path="/places" element={<Places />} />
        <Route path="/saved" element={<Saved />} />
        <Route path="*" element={<Nearby />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
