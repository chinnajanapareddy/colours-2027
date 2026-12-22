import { Component, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { getFestivalDataVersion, subscribeFestivalData, syncFestivalFromBackend } from "@/data";
import { Layout } from "@/components/layout/Layout";
import { ThemeProvider } from "@/lib/theme";
import { ErrorState, EmptyState, Button } from "@/components/ui/primitives";
import { matchPath, useLocation } from "@/lib/router";
import About from "@/pages/About";
import AIPage from "@/pages/AIPage";
import Categories from "@/pages/Categories";
import Contact from "@/pages/Contact";
import { EventDetailsPage, EventsPage, SearchPage } from "@/pages/Discovery";
import { AdminDashboard, VendorDashboard } from "@/pages/Dashboards";
import Explore from "@/pages/Explore";
import FoodStalls from "@/pages/FoodStalls";
import GameStalls from "@/pages/GameStalls";
import { CreoPage, CulturalsPage, SportsPage } from "@/pages/EventsSection";
import Home from "@/pages/Home";
import MapPage from "@/pages/ArenaMapPage";
import Offers from "@/pages/Offers";
import PlanPage from "@/pages/PlanPage";
import ProfilePage from "@/pages/ProfilePage";
import FavoritesPage from "@/pages/FavoritesPage";
import MorePage from "@/pages/MorePage";
import Register from "@/pages/Register";
import StallProfile from "@/pages/StallProfile";
import Welcome from "@/pages/Welcome";

function NotFound() {
  return (
    <div className="wrap py-20">
      <EmptyState icon="compass" title="Page not found" body="That page isn’t on the ground map." action={<Button to="/" tone="ink">Back home</Button>} />
    </div>
  );
}

function Routes() {
  const { path } = useLocation();
  const event = matchPath("/events/:id", path);
  if (event) return <EventDetailsPage id={event.id} />;
  const stall = matchPath("/stalls/:id", path);
  if (stall) return <StallProfile key={stall.id} id={stall.id} />;
  switch (path) {
    case "/":
      return <Home />;
    case "/events":
      return <EventsPage />;
    case "/search":
      return <SearchPage />;
    case "/welcome":
      return <Welcome />;
    case "/stalls":
      return <Explore />;
    case "/food":
      return <FoodStalls />;
    case "/games":
      return <GameStalls />;
    case "/sports":
      return <SportsPage />;
    case "/culturals":
      return <CulturalsPage />;
    case "/creo":
      return <CreoPage />;
    case "/map":
      return <MapPage />;
    case "/offers":
      return <Offers />;
    case "/categories":
      return <Categories />;
    case "/plan":
      return <PlanPage />;
    case "/profile":
      return <ProfilePage />;
    case "/favorites":
      return <FavoritesPage />;
    case "/more":
      return <MorePage />;
    case "/ai":
      return <AIPage />;
    case "/register":
      return <Register />;
    case "/about":
      return <About />;
    case "/contact":
      return <Contact />;
    case "/vendor":
      return <VendorDashboard />;
    case "/admin":
      return <AdminDashboard />;
    default:
      return <NotFound />;
  }
}

class Boundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    if (this.state.error)
      return (
        <div className="wrap py-20">
          <ErrorState body="This page hit a snag. Reload to try again." onRetry={() => window.location.reload()} />
        </div>
      );
    return this.props.children;
  }
}

export default function App() {
  const { path } = useLocation();
  useSyncExternalStore(subscribeFestivalData, getFestivalDataVersion);

  useEffect(() => {
    void syncFestivalFromBackend();
    let lastSyncAt = Date.now();
    const syncWhenVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastSyncAt < 30_000) return;
      lastSyncAt = Date.now();
      void syncFestivalFromBackend(true);
    };
    const intervalId = window.setInterval(syncWhenVisible, 60_000);
    window.addEventListener("focus", syncWhenVisible);
    document.addEventListener("visibilitychange", syncWhenVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", syncWhenVisible);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, []);

  return (
    <ThemeProvider>
      <Layout hideFooter={path === "/ai" || path === "/map"} edgeToEdge={path === "/map"}>
        <Boundary key={path}>
          <Routes />
        </Boundary>
      </Layout>
    </ThemeProvider>
  );
}
