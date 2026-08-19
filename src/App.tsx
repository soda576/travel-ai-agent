import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
import MarketingShell from "./components/layout/MarketingShell";
import CitySelector from "./components/layout/CitySelector";
import VisitRecordModal from "./components/visit/VisitRecordModal";
import { authService } from "./services/authService";
import { cityService } from "./services/cityService";
import { storageService } from "./services/storageService";
import type { AppContextValue } from "./appContext";
import type { Place } from "./types/place";

const ConsoleHomePage = lazy(() => import("./pages/ConsoleHomePage"));
const ExplorePage = lazy(() => import("./pages/ExplorePage"));
const TripsConsolePage = lazy(() => import("./pages/TripsConsolePage"));
const LandingPage = lazy(() => import("./pages/LandingPage"));
const PlanEntryPage = lazy(() => import("./pages/PlanEntryPage"));
const PlannerPage = lazy(() => import("./pages/PlannerPage"));
const PlaceDetailPage = lazy(() => import("./pages/PlaceDetailPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const AdminPlacesPage = lazy(() => import("./pages/AdminPlacesPage"));
const LegalPage = lazy(() => import("./pages/LegalPage"));

export default function App() {
  const [preferences, setPreferences] = useState(storageService.getPreferences());
  const [wishlist, setWishlist] = useState(storageService.getWishlist());
  const [visits, setVisits] = useState(storageService.getVisits());
  const [session, setSession] = useState(authService.getLocalSession());
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [cityMessage, setCityMessage] = useState("");
  const [visitPlace, setVisitPlace] = useState<Place>();
  const [toast, setToast] = useState("");
  const city = cityService.getCity(preferences.currentCityId);

  const refreshState = async () => {
    setPreferences(storageService.getPreferences());
    setSession(await authService.getSession());

    try {
      const [{ appDataService }, { placeService }] = await Promise.all([
        import("./services/appDataService"),
        import("./services/placeService"),
      ]);
      await placeService.hydrateFromCloud(city.id);
      setWishlist(await appDataService.getWishlist());
      setVisits(await appDataService.getVisits());
    } catch {
      setWishlist(storageService.getWishlist());
      setVisits(storageService.getVisits());
    }
  };

  useEffect(() => {
    storageService.savePreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    void refreshState();
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 2200);
  };

  const context = useMemo<AppContextValue>(
    () => ({
      city,
      wishlist,
      visits,
      session,
      refreshState,
      onAuthChange: () => {
        void refreshState();
      },
      onWishlist: async (place) => {
        try {
          const { appDataService } = await import("./services/appDataService");
          setWishlist(await appDataService.toggleWishlist(place));
        } catch (error) {
          showToast(error instanceof Error ? error.message : "收藏失败，请稍后再试。");
        }
      },
      onVisited: (place) => setVisitPlace(place),
    }),
    [city, wishlist, visits, session],
  );

  const selectCity = (cityId: string) => {
    const { city: nextCity, message } = cityService.switchCity(cityId);
    setPreferences((current) => ({ ...current, currentCityId: nextCity.id }));
    setCityMessage(message ?? "");
    setCityModalOpen(false);
    if (message) setTimeout(() => setCityMessage(""), 2200);
  };

  return (
    <>
      {cityMessage && (
        <div className="fixed left-1/2 top-20 z-[60] -translate-x-1/2 rounded-full bg-[var(--qn-ink)] px-5 py-3 text-sm font-bold text-[var(--qn-canvas)]">
          {cityMessage}
        </div>
      )}
      {toast && (
        <div className="fixed left-1/2 top-20 z-[60] -translate-x-1/2 border border-[var(--qn-line-strong)] bg-[var(--qn-surface)] px-5 py-3 text-sm font-bold text-[var(--qn-ink)]">
          {toast}
        </div>
      )}
      <Suspense fallback={<div className="route-loading">正在加载页面…</div>}>
        <Routes>
          {/* Landing Marketing Site */}
          <Route element={<MarketingShell city={city} onCityClick={() => setCityModalOpen(true)} context={context} />}>
            <Route path="/" element={<LandingPage />} />
          </Route>

          {/* Console & Application Shell */}
          <Route element={<AppShell city={city} onCityClick={() => setCityModalOpen(true)} context={context} />}>
            <Route path="/app" element={<ConsoleHomePage />} />
            <Route path="/app/explore" element={<ExplorePage />} />
            <Route path="/app/trips" element={<TripsConsolePage />} />
            <Route path="/app/trips/:id" element={<TripsConsolePage />} />
            <Route path="/app/settings" element={<SettingsPage />} />

            {/* Legacy compatibility routes */}
            <Route path="/plan" element={<PlanEntryPage />} />
            <Route path="/random" element={<Navigate to="/app/explore" replace />} />
            <Route path="/planner" element={<PlannerPage />} />
            <Route path="/inspiration" element={<Navigate to="/plan" replace />} />
            <Route path="/places/:placeId" element={<PlaceDetailPage />} />
            <Route path="/footprint" element={<Navigate to="/app/explore?tab=footprint" replace />} />
            <Route path="/wishlist" element={<Navigate to="/app" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/admin/places" element={<AdminPlacesPage />} />
            <Route path="/privacy" element={<LegalPage type="privacy" />} />
            <Route path="/terms" element={<LegalPage type="terms" />} />
            <Route path="/sources" element={<LegalPage type="sources" />} />
            <Route path="/feedback" element={<LegalPage type="feedback" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
      <CitySelector open={cityModalOpen} cities={cityService.listCities()} onClose={() => setCityModalOpen(false)} onSelect={selectCity} />
      <VisitRecordModal
        open={Boolean(visitPlace)}
        place={visitPlace}
        onClose={() => setVisitPlace(undefined)}
        onSave={(data) => {
          if (!visitPlace) return;
          void (async () => {
            const { appDataService } = await import("./services/appDataService");
            const nextVisits = await appDataService.addVisit(
              {
                placeId: visitPlace.id,
                cityId: visitPlace.cityId,
                ...data,
              },
              data.photoFiles,
            );
            return nextVisits;
          })()
            .then(async (nextVisits) => {
              const { appDataService } = await import("./services/appDataService");
              setVisits(nextVisits);
              setWishlist(await appDataService.getWishlist());
              setVisitPlace(undefined);
            })
            .catch((error) => showToast(error instanceof Error ? error.message : "保存足迹失败。"));
        }}
      />
    </>
  );
}
