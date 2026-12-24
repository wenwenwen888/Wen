import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { ScrollToTop } from './components/ScrollToTop';
import { HomePage } from './pages/HomePage';

const OriginsPage = lazy(() => import('./pages/OriginsPage'));
const BookletPage = lazy(() => import('./pages/BookletPage'));
const RootsPage = lazy(() => import('./pages/RootsPage'));
const VillagesPage = lazy(() =>
  import('./pages/VillagesPage').then((m) => ({ default: m.VillagesPage }))
);
const VillageDetailPage = lazy(() =>
  import('./pages/VillageDetailPage').then((m) => ({ default: m.VillageDetailPage }))
);
const LineagePage = lazy(() =>
  import('./pages/LineagePage').then((m) => ({ default: m.LineagePage }))
);
const LocalEditorPage = lazy(() =>
  import('./pages/LocalEditorPage').then((m) => ({ default: m.LocalEditorPage }))
);
const WanyilangSpecialPage = lazy(() =>
  import('./pages/WanyilangSpecialPage').then((m) => ({ default: m.WanyilangSpecialPage }))
);
const TangSangongSpecialPage = lazy(() =>
  import('./pages/TangSangongSpecialPage').then((m) => ({ default: m.TangSangongSpecialPage }))
);
const HakkaShichengSpecialPage = lazy(() =>
  import('./pages/HakkaShichengSpecialPage').then((m) => ({ default: m.HakkaShichengSpecialPage }))
);
const BashuHuguangSpecialPage = lazy(() =>
  import('./pages/BashuHuguangSpecialPage').then((m) => ({ default: m.BashuHuguangSpecialPage }))
);
const HmtOverseasSpecialPage = lazy(() =>
  import('./pages/HmtOverseasSpecialPage').then((m) => ({ default: m.HmtOverseasSpecialPage }))
);
const GalleryPage = lazy(() =>
  import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);

const RouteFallback: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-ink-muted">
    正在加载展厅页面…
  </div>
);

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Layout>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/origins" element={<OriginsPage />} />
              <Route path="/roots" element={<RootsPage />} />
              <Route path="/villages" element={<VillagesPage />} />
              <Route path="/villages/:id/booklet" element={<BookletPage />} />
              <Route path="/villages/:id" element={<VillageDetailPage />} />
              <Route path="/lineage" element={<LineagePage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/special/wanyilang" element={<WanyilangSpecialPage />} />
              <Route path="/special/tang-sangong" element={<TangSangongSpecialPage />} />
              <Route path="/special/hakka-shicheng" element={<HakkaShichengSpecialPage />} />
              <Route path="/special/bashu-huguang" element={<BashuHuguangSpecialPage />} />
              <Route path="/special/hmt-overseas" element={<HmtOverseasSpecialPage />} />
              <Route path="/editor" element={<LocalEditorPage />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
