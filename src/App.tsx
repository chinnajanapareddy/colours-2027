import { useEffect } from "react";
import { ContestPopup } from "@/components/ContestPopup";
import { DiariesPopup } from "@/components/DiariesPopup";
import { Footer } from "@/components/Footer";
import { Games } from "@/components/games/Games";
import { Intro } from "@/components/Intro";
import { Dock, Nav, Toast } from "@/components/Nav";
import { Stories } from "@/components/Stories";
import { EmptyBlock } from "@/components/StatusViews";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { AppProvider } from "@/lib/appContext";
import { FestivalProvider } from "@/lib/festival";
import { Link, matchPath, useLocation } from "@/lib/router";
import AskPage from "@/pages/AskPage";
import DiariesPage from "@/pages/DiariesPage";
import { LoginPage, ProfilePage } from "@/pages/AuthPages";
import { EventDetailsPage, EventsPage } from "@/pages/EventsPage";
import { FoodDetailsPage, FoodPage, StallDetailsPage } from "@/pages/FoodPage";
import HomePage from "@/pages/HomePage";
import MapPage from "@/pages/MapPage";
import OffersPage from "@/pages/OffersPage";
import PlanPage from "@/pages/PlanPage";

function Routes() {
  const { path } = useLocation();

  const eventMatch = matchPath("/events/:eventId", path);
  if (eventMatch) return <EventDetailsPage eventId={eventMatch.eventId} />;

  const foodMatch = matchPath("/food/:itemId", path);
  if (foodMatch) return <FoodDetailsPage itemId={foodMatch.itemId} />;

  const stallMatch = matchPath("/stalls/:stallId", path);
  if (stallMatch) return <StallDetailsPage stallId={stallMatch.stallId} />;

  switch (path) {
    case "/":
      return <HomePage />;
    case "/events":
      return <EventsPage />;
    case "/food":
      return <FoodPage />;
    case "/offers":
      return <OffersPage />;
    case "/map":
      return <MapPage />;
    case "/ask":
      return <AskPage />;
    case "/my-plan":
      return <PlanPage />;
    case "/games":
      return <Games />;
    case "/stories":
      return <Stories />;
    case "/diaries":
      return <DiariesPage />;
    case "/login":
    case "/passes":
      return <LoginPage />;
    case "/profile":
      return <ProfilePage />;
    default:
      return (
        <div className="mx-auto max-w-xl px-4 py-20">
          <EmptyBlock
            title="Page not found"
            body={`No route matches "${path}".`}
            action={<Link to="/" className="inline-flex h-11 items-center rounded-[3px] bg-ink px-5 text-sm font-semibold text-white">Back Home</Link>}
          />
        </div>
      );
  }
}

export default function App() {
  const { path } = useLocation();

  useEffect(() => {
    trackAnalyticsEvent("page_view", path);
    if (path === "/stories") {
      trackAnalyticsEvent("story_visit", path);
    } else if (path === "/diaries") {
      trackAnalyticsEvent("diary_feed_visit", path);
    }
  }, [path]);

  return (
    <AppProvider>
      <FestivalProvider>
        <div className="flex min-h-screen flex-col bg-white text-ink">
          <Intro />
          <ContestPopup />
          <DiariesPopup />
          <Nav />
          <main className="flex-1 pb-20 lg:pb-0">
            <Routes />
          </main>
          {path === "/" && <Footer />}
          <Dock />
          <Toast />
        </div>
      </FestivalProvider>
    </AppProvider>
  );
}
