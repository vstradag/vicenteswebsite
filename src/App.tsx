import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import VisitTracker from "./components/VisitTracker";
// The homepage is eager so the portrait paints without waiting for an extra
// chunk; the 3D character inside it still loads lazily (see Character/index).
import MainContainer from "./components/MainContainer";
import CharacterModel from "./components/Character";
import "./App.css";

const MyWorks = lazy(() => import("./pages/MyWorks"));
const Artwork = lazy(() => import("./pages/Artwork"));
const ArtworkPiece = lazy(() => import("./pages/ArtworkPiece"));
const Play = lazy(() => import("./pages/Play"));
const Visits = lazy(() => import("./pages/Visits"));
const NotFound = lazy(() => import("./pages/NotFound"));

const PageFallback = () => <div className="page-loading" role="status" aria-label="Loading" />;

/** Same layout on every viewport: portrait hero first, 3D character second. */
function HomePage() {
  return (
    <main className="main-body">
      <MainContainer>
        <CharacterModel />
      </MainContainer>
    </main>
  );
}

const page = (element: JSX.Element) => <Suspense fallback={<PageFallback />}>{element}</Suspense>;

const App = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/myworks" element={page(<MyWorks />)} />
        <Route path="/artwork" element={page(<Artwork />)} />
        <Route path="/artwork/:slug" element={page(<ArtworkPiece />)} />
        <Route path="/play" element={page(<Play />)} />
        <Route path="/visits" element={page(<Visits />)} />
        <Route path="*" element={page(<NotFound />)} />
      </Routes>
      <VisitTracker />
      <Analytics />
    </BrowserRouter>
  );
};

export default App;
