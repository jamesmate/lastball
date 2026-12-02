import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './styles/global.css';
import Nearby from './pages/Nearby';
import RangeDetail from './pages/RangeDetail';
import Trips from './pages/Trips';
import TripRanges from './pages/TripRanges';
import Places from './pages/Places';
import Saved from './pages/Saved';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Nearby />} />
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
