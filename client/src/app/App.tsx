import { BrowserRouter, Routes, Route } from 'react-router-dom';
import MainLayout from '../components/Layout/MainLayout';
import './App.css';
import React, { lazy, Suspense}from 'react';

// 懒加载, 提高首屏加载速度
const P2PTransfer = lazy(() => import('../features/P2PTransfer/P2PTransfer'));
const ShortLink = lazy(() => import('../features/ShortLink/ShortLink'));
const OnlineMessage = lazy(() => import('../features/OnlineMessage/OnlineMessage'));
const SpecialCalculator = lazy(() => import('../features/SpecialCalculator/SpecialCalculator'));
const Apps = lazy(() => import('../features/Apps/Apps'));
const Home = lazy(() => import('../features/Home/Home'));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div>Loading...</div>}>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route index element={<Home />} />
            <Route path="apps" element={<Apps />} />
            <Route path="apps/p2p-transfer" element={<P2PTransfer />} />
            <Route path="apps/link" element={<ShortLink />} />
            <Route path="apps/online-message" element={<OnlineMessage />} />
            <Route path="apps/special-calculator" element={<SpecialCalculator />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;