import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { ScrollToTop } from './components/ScrollToTop';
import { HomePage } from './pages/HomePage';
import { VillagesPage } from './pages/VillagesPage';
import { VillageDetailPage } from './pages/VillageDetailPage';
import { LineagePage } from './pages/LineagePage';
import { LocalEditorPage } from './pages/LocalEditorPage';

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/villages" element={<VillagesPage />} />
            <Route path="/villages/:id" element={<VillageDetailPage />} />
            <Route path="/lineage" element={<LineagePage />} />
            <Route path="/editor" element={<LocalEditorPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
