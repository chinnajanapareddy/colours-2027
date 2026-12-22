import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Compass,
  Gamepad2,
  Heart,
  Info,
  MapPinned,
  MessageCircle,
  Moon,
  Music2,
  Settings,
  Sparkles,
  Sun,
  Trophy,
  Utensils,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { announcements, offers, stalls } from "@/data";
import { Link } from "@/lib/router";
import { useFavourites } from "@/lib/favourites";
import { useTheme } from "@/lib/theme";

type Service = {
  label: string;
  description: string;
  to: string;
  icon: LucideIcon;
};

const GROUPS: { title: string; description: string; services: Service[] }[] = [
  {
    title: "AI Assistants",
    description: "Personalised help, powered by the festival assistants.",
    services: [
      { label: "Ask Colours", description: "Get answers about the festival.", to: "/ai?agent=chat", icon: MessageCircle },
      { label: "Food Recommender", description: "Find dishes to match your taste.", to: "/ai?agent=recommend", icon: Utensils },
      { label: "Map Guide", description: "Ask the map assistant for guidance.", to: "/ai?agent=map", icon: MapPinned },
      { label: "Day Planner", description: "Build a personal festival itinerary.", to: "/ai?agent=dayplan", icon: CalendarDays },
    ],
  },
  {
    title: "Festival Experiences",
    description: "Browse the official festival programme.",
    services: [
      { label: "Games", description: "Explore fete game stalls.", to: "/games", icon: Gamepad2 },
      { label: "Events", description: "See sports and festival events.", to: "/sports", icon: Compass },
      { label: "Competitions", description: "Discover the Creo programme.", to: "/creo", icon: Trophy },
      { label: "Live Stage", description: "Browse cultural performances.", to: "/culturals", icon: Music2 },
    ],
  },
  {
    title: "Personal Space",
    description: "Keep your festival plans and saved items together.",
    services: [
      { label: "My Profile", description: "View your visitor profile.", to: "/profile", icon: UserRound },
      { label: "My Favourites", description: "Return to saved stalls and dishes.", to: "/favorites", icon: Heart },
      { label: "Saved Offers", description: "See the offers you saved.", to: "/favorites?view=offers", icon: Sparkles },
      { label: "My Plan", description: "Review your saved itinerary.", to: "/plan", icon: CalendarDays },
    ],
  },
  {
    title: "Festival Information",
    description: "Useful details for planning your visit.",
    services: [
      { label: "About COLOURS", description: "Learn about the festival.", to: "/about", icon: Info },
      { label: "Festival Guide", description: "Open the interactive map.", to: "/map", icon: Compass },
      { label: "Help & Support", description: "Find festival contact information.", to: "/contact", icon: MessageCircle },
      { label: "Contact Us", description: "Reach the organising team.", to: "/contact", icon: UserRound },
    ],
  },
];

function ServiceCard({ service, index }: { service: Service; index: number }) {
  const ServiceIcon = service.icon;
  return (
    <Link to={service.to} className="group block min-w-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.24, delay: Math.min(index * 0.035, 0.14) }}
        whileHover={{ y: -3 }}
        whileTap={{ scale: 0.985 }}
        className="flex h-full min-h-[6.25rem] items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)] transition-colors group-hover:border-[var(--accent-gold)] sm:p-4"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
          <ServiceIcon size={19} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2 font-semibold text-[var(--text)]">
            <span>{service.label}</span>
            <ChevronRight className="shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5" size={16} aria-hidden="true" />
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-[var(--text-muted)]">{service.description}</span>
        </span>
      </motion.div>
    </Link>
  );
}

export default function MorePage() {
  const { theme, toggleTheme } = useTheme();
  const favouriteIds = useFavourites();
  const [showUpdates, setShowUpdates] = useState(false);
  const featuredStall = stalls.find((stall) => stall.allocationStatus === "confirmed") ?? stalls[0];
  const savedOfferCount = favouriteIds.filter((id) => id.startsWith("offer:")).length;

  return (
    <div className="min-h-screen bg-[var(--bg)] pb-nav text-[var(--text)] lg:pb-10">
      <section className="wrap pt-5 sm:pt-8">
        <p className="eyebrow text-[var(--primary)]">COLOURS ’27 · YOUR FESTIVAL</p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight sm:text-4xl">Explore More</h1>
        <p className="mt-2 max-w-xl text-sm text-[var(--text-muted)] sm:text-base">Everything you need for COLOURS ’27.</p>

        <div className="relative mt-5 min-h-48 overflow-hidden rounded-[1.75rem] bg-[#5E1828] p-5 text-white shadow-[var(--shadow-floating)] sm:min-h-56 sm:p-8">
          {featuredStall?.image && (
            <img
              src={featuredStall.image}
              alt=""
              aria-hidden="true"
              className="absolute inset-y-0 right-0 h-full w-2/3 object-cover opacity-45 [mask-image:linear-gradient(to_right,transparent,black_65%)]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#5E1828] via-[#5E1828]/90 to-transparent" aria-hidden="true" />
          <div className="relative z-10 max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-[#F5C96B]">
              <Sparkles size={13} aria-hidden="true" /> Your Festival Companion
            </span>
            <h2 className="mt-3 font-serif text-2xl font-bold sm:text-3xl">Make every moment count.</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/80">Discover experiences, plan your day and find your festival favourites.</p>
            <Link to="/plan" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full bg-[#F5C96B] px-4 text-sm font-bold text-[#3A1D1D] transition hover:brightness-105">
              Plan Your Day <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <div className="wrap space-y-7 py-7 sm:py-9">
        {GROUPS.map((group) => (
          <section key={group.title} aria-labelledby={`more-${group.title.replace(/\W+/g, "-").toLowerCase()}`}>
            <div className="mb-3">
              <h2 id={`more-${group.title.replace(/\W+/g, "-").toLowerCase()}`} className="font-serif text-xl font-bold sm:text-2xl">{group.title}</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">{group.description}</p>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {group.services.map((service, index) => (
                <ServiceCard key={service.label} service={service} index={index} />
              ))}
            </div>
          </section>
        ))}

        <section aria-labelledby="more-account">
          <h2 id="more-account" className="font-serif text-xl font-bold sm:text-2xl">Account &amp; Settings</h2>
          <p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">Manage festival updates and your app appearance.</p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              aria-expanded={showUpdates}
              aria-controls="festival-updates"
              onClick={() => setShowUpdates((open) => !open)}
              className="flex min-h-[6.25rem] items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--accent-gold)]"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><Bell size={19} aria-hidden="true" /></span>
              <span><span className="block font-semibold">Notifications</span><span className="mt-1 block text-xs text-[var(--text-muted)]">{announcements.length} festival {announcements.length === 1 ? "update" : "updates"}</span></span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex min-h-[6.25rem] items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-[var(--shadow-card)] transition hover:border-[var(--accent-gold)]"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]">
                {theme === "night" ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
              </span>
              <span><span className="block font-semibold">Appearance</span><span className="mt-1 block text-xs text-[var(--text-muted)]">Switch to {theme === "night" ? "Morning" : "Night"} theme</span></span>
            </button>
            <Link to="/profile" className="flex min-h-[6.25rem] items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] transition hover:border-[var(--accent-gold)]">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--primary)]"><Settings size={19} aria-hidden="true" /></span>
              <span><span className="block font-semibold">Settings</span><span className="mt-1 block text-xs text-[var(--text-muted)]">Manage your visitor preferences.</span></span>
            </Link>
            <div className="flex min-h-[6.25rem] items-start gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/60 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--surface-2)] text-[var(--text-muted)]"><UserRound size={19} aria-hidden="true" /></span>
              <span><span className="block font-semibold">Sign out</span><span className="mt-1 block text-xs text-[var(--text-muted)]">No public sign-in session is active.</span></span>
            </div>
          </div>
          {showUpdates && (
            <div id="festival-updates" className="mt-3 grid gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2 sm:p-5">
              {announcements.length > 0 ? announcements.map((item) => (
                <article key={item.id} className="rounded-xl bg-[var(--bg)] p-4">
                  <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[var(--primary)]">{item.category}</p>
                  <h3 className="mt-1 font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">{item.body}</p>
                </article>
              )) : (
                <p className="text-sm text-[var(--text-muted)]">There are no festival announcements right now.</p>
              )}
              {offers.length > 0 && (
                <Link to="/offers" className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4 text-sm font-semibold transition hover:border-[var(--accent-gold)]">
                  <span>{offers.length} current offers · {savedOfferCount} saved</span><ChevronRight size={16} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </section>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
          COLOURS ’27 takes place January 7–9, 2027 at Aditya University, Surampalem.
        </div>
      </div>
    </div>
  );
}
