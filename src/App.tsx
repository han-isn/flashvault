import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AppShell } from "@/components/app-shell/app-shell";
import { OnboardingGate } from "@/components/onboarding-gate";
import { VaultPage } from "@/pages/vault-page";
import { DiscoverPage } from "@/pages/discover-page";
import { DownloadsPage } from "@/pages/downloads-page";
import { SettingsPage } from "@/pages/settings-page";
import { OnboardingPage } from "@/pages/onboarding-page";
import { GameDetailPage } from "@/pages/game-detail-page";
import { PlayerPage } from "@/pages/player-page";

function CatalogRedirect() {
  const { gameId } = useParams();
  return <Navigate to={gameId ? `/game/${gameId}` : "/discover"} replace />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<OnboardingGate />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<AppShell />}>
            <Route index element={<VaultPage />} />
            <Route path="discover" element={<DiscoverPage />} />
            <Route path="vault" element={<Navigate to="/" replace />} />
            <Route path="downloads" element={<DownloadsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="collections" element={<Navigate to="/" replace />} />
            <Route path="collections/:collectionId" element={<Navigate to="/" replace />} />
            <Route path="catalog/:gameId" element={<CatalogRedirect />} />
            <Route path="game/:gameId" element={<GameDetailPage />} />
            <Route path="player/:gameId" element={<PlayerPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
