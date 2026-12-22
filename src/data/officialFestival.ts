export type OfficialSection = "food" | "games" | "prohibited";
export type AllocationStatus = "confirmed" | "pending_allocation" | "suspended";
export type MainStallCategory = "food" | "games" | "unassigned";
export type DietType = "veg" | "nonveg" | "egg";

export interface OfficialCategorySeed {
  id: string;
  name: string;
  short: string;
  section: OfficialSection;
  officialNumber: number;
  image: string;
  blurb: string;
  isSelectable: boolean;
  isProhibited: boolean;
  isOfficial: boolean;
}

export interface OfficialEventItem {
  id: string;
  slug?: string;
  title: string;
  section: "general" | "sports" | "culturals" | "creo";
  subGroup?: string;
  participationType?: string;
  description?: string;
  venue: string;
  dayIso: string;
  startTime: string;
  endTime: string;
  timingConfirmed?: boolean;
  feeInfo?: string;
  registrationDeadline?: string;
  image?: string;
  eligibility?: string;
  rules?: string[];
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  category: string;
  pinned: boolean;
}

export const OFFICIAL_FESTIVAL_INFO = {
  name: "COLOURS 2027",
  institution: "Aditya University",
  event: "A National Level Youth Festival",
  dates: "7, 8 and 9 January 2027",
  startDate: "2027-01-07",
  endDate: "2027-01-09",
  venue: "Aditya University, Surampalem, Andhra Pradesh, India",
  expectedParticipation: "50,000 young aspirants from various institutes",
  sections: ["Fete – Food Stalls", "Fete – Game Stalls", "Sports", "Culturals", "Creo"],
  totalStallSlots: 152,
};

export const OFFICIAL_AUCTION_INFO = {
  dates: "16 and 17 December 2026",
  venue: "Abdul Kalam Bhavan Seminar Hall",
  depositInr: 10000,
  cashCounterVenue: "Cotton Bhavan Cash Counter",
  finalBalanceDeadline: "28 December 2026",
  maxStallsPerParticipant: 2,
  maxAuctionTeamSizePerStall: 2,
  eligibility: [
    "Any student currently pursuing a programme at Aditya University is eligible to participate.",
    "A participation deposit of ₹10,000 per auction must be paid.",
    "Payment receipt must be produced at the time of auction.",
    "Deposit will be refunded to participants who do not secure any stall.",
    "Each participant is permitted to own a maximum of two stalls.",
  ],
  rules: [
    "Immediately after winning the bid, the successful bidder must register in person in their own name as the stall owner and pay the prescribed deposit in cash at the Cotton Bhavan Cash Counter.",
    "The successful bidder must pay 80% of the total bid amount within two days of the auction.",
    "The remaining 20% of the total bid amount must be paid on or before 28 December 2026.",
    "No refund of deposit will be made if a bidder abandons stall ownership after successful allocation.",
    "Stall ownership cannot be transferred through private agreements. If such a transfer occurs, the stall allotment will be cancelled and necessary action will be taken.",
    "Only two persons are permitted to participate in the auction for each stall.",
    "Any candidate found influencing other students not to participate in the auction or encouraging withdrawals will be disqualified and blacklisted.",
  ],
  contacts: [
    { name: "Mr. J. D. Venkatesh", phone: "77310 27776" },
    { name: "Mr. A. V. Madhava Rao", phone: "95055 18255" },
  ],
};

function foodImg(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("biryani") || n.includes("haleem") || n.includes("ragi") || n.includes("bamboo") || n.includes("seafood") || n.includes("chicken") || n.includes("tandoori") || n.includes("kerala")) return "/img/biryani.jpg";
  if (n.includes("momo") || n.includes("manchurian") || n.includes("noodle") || n.includes("fried rice") || n.includes("korean") || n.includes("soups") || n.includes("veg starters")) return "/img/momos.jpg";
  if (n.includes("dosa") || n.includes("tiffin") || n.includes("chapathi") || n.includes("roti")) return "/img/dosa.jpg";
  if (n.includes("chaat") || n.includes("bajji") || n.includes("pav") || n.includes("fries")) return "/img/chaat.jpg";
  if (n.includes("pizza") || n.includes("omelette")) return "/img/pizza.jpg";
  if (n.includes("roll") || n.includes("shawarma")) return "/img/rolls.jpg";
  if (n.includes("ice") || n.includes("chocolate") || n.includes("dessert") || n.includes("bakery") || n.includes("peechumittai") || n.includes("bobbatlu") || n.includes("kulfi") || n.includes("putharekulu") || n.includes("jalebi") || n.includes("waffle") || n.includes("paan")) return "/img/desserts.jpg";
  return "/img/drinks.jpg";
}

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const FOOD_NAMES = [
  "Biryani", "Cool Drinks", "Fried Rice", "Chaat & Pani Puri", "Ice Cream",
  "Manchurian", "Chocolate Fountain", "Juice Point", "Rolls & Frankies", "Haleem",
  "Fried Chicken", "Tandoori", "Bajji & Samosa", "Momos", "Milk Items",
  "Bamboo Chicken", "Seafood", "Desserts", "Fruits & Coconut", "Shawarma",
  "Bakery Products", "Dosa", "Soups", "Tiffins", "Bread Omelette & Egg Kulfi",
  "Chapathi & Pulka", "French Fries & Spring Potato", "Peechumittai", "Coffee & Tea", "Noodles",
  "Sugarcane Juice", "Kerala Specials", "Live Bobbatlu", "Pizza", "Roti",
  "Fire Paan", "Veg Starters", "Pav Bhaji & Vada Pav", "Kulfi", "Live Putharekulu",
  "Jalebi", "Ice Crush", "Ragi Sangati & Natu Kodi Pulusu", "Waffles", "Korean Cuisine",
];

const GAME_NAMES = [
  "Jukebox", "Tattoo", "Scary House", "Photo Shoot", "Glass Ball",
  "AR & VR", "Gun Shooting", "Lucky Six", "Flower Nursery", "Hair Style & Nail Art",
  "Darts", "Fish Spa", "Ring Game", "Bottle Up", "Horn & Balloon",
  "Melody Hub", "Mystery Box Game", "Ping Pong", "Wood Art", "Buzz Wire",
  "Bouncing Ball", "Catch the Stick", "Archery", "Graphology", "Slow Biking",
];

export const PROHIBITED_GAME_NAMES = ["Dice", "Cards", "Lucky 7", "Colour Ball"] as const;

export const OFFICIAL_FOOD_CATEGORIES: OfficialCategorySeed[] = FOOD_NAMES.map((name, i) => ({
  id: `food-${String(i + 1).padStart(2, "0")}-${slugify(name)}`,
  name,
  short: name.length > 22 ? name.slice(0, 20) + "…" : name,
  section: "food",
  officialNumber: i + 1,
  image: foodImg(name),
  blurb: `Official Fete Food Category #${i + 1}: ${name}`,
  isSelectable: true,
  isProhibited: false,
  isOfficial: true,
}));

export const OFFICIAL_GAME_CATEGORIES: OfficialCategorySeed[] = GAME_NAMES.map((name, i) => ({
  id: `game-${String(i + 1).padStart(2, "0")}-${slugify(name)}`,
  name,
  short: name.length > 22 ? name.slice(0, 20) + "…" : name,
  section: "games",
  officialNumber: i + 1,
  image: "/img/drinks.jpg",
  blurb: `Official Fete Game Category #${i + 1}: ${name}`,
  isSelectable: true,
  isProhibited: false,
  isOfficial: true,
}));

export const OFFICIAL_SPORTS_EVENTS: OfficialEventItem[] = [
  { id: "sport-01-football-men", title: "Football (Men)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Team (Men)", description: "Men's inter-collegiate football tournament at COLOURS 2027.", venue: "University Sports Complex (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Registered college athletes." },
  { id: "sport-02-volleyball-men", title: "Volleyball (Men)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Team (Men)", description: "Men's volleyball championship at Aditya University.", venue: "University Sports Complex (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Registered college athletes." },
  { id: "sport-03-basketball", title: "Basketball (Men & Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Team (Men & Women)", description: "Men's and Women's basketball tournament.", venue: "Basketball Court (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Separate Men & Women divisions." },
  { id: "sport-04-kabaddi", title: "Kabaddi (Men & Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Team (Men & Women)", description: "Inter-university Kabaddi championship for Men & Women.", venue: "Sports Grounds (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Men & Women categories." },
  { id: "sport-05-kho-kho", title: "Kho-Kho (Men & Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Team (Men & Women)", description: "Kho-Kho competition for Men and Women.", venue: "Sports Grounds (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Men & Women categories." },
  { id: "sport-06-throwball-women", title: "Throwball (Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Team (Women)", description: "Women's Throwball tournament.", venue: "Sports Grounds (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Women teams." },
  { id: "sport-07-table-tennis-singles", title: "Table Tennis Singles (Men & Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Singles (Men & Women)", description: "Indoor Table Tennis Singles tournament.", venue: "Indoor Arena (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Singles (Men & Women)." },
  { id: "sport-08-chess", title: "Chess (Men & Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Individual (Men & Women)", description: "Inter-collegiate Chess tournament.", venue: "Indoor Hall (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Men & Women divisions." },
  { id: "sport-09-tennikoit-singles-women", title: "Tennikoit Singles (Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Singles (Women)", description: "Women's Tennikoit Singles competition.", venue: "Sports Grounds (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Women Singles." },
  { id: "sport-10-badminton-singles", title: "Badminton Singles (Men & Women)", section: "sports", subGroup: "Team & Individual Sports", participationType: "Singles (Men & Women)", description: "Indoor Badminton Singles championship.", venue: "Badminton Courts (Pending Confirmation)", dayIso: "2027-01-09", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Men & Women Singles." },
  ...["100m", "200m", "400m", "800m", "1500m"].map((d) => ({
    id: `sport-run-${d}`,
    title: d,
    section: "sports" as const,
    subGroup: "Running Events",
    participationType: "Track Event",
    description: `Official COLOURS 2027 ${d} track race.`,
    venue: "Athletics Track (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending confirmation",
    eligibility: "Eligibility & heats timing pending official confirmation.",
  })),
  { id: "sport-16-5km-cross-country", title: "5 Km Cross Country (Men & Women)", section: "sports", subGroup: "Running Events", participationType: "Men & Women", description: "5 Km Cross Country distance race for Men & Women.", venue: "Campus Track (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Men & Women categories." },
  { id: "sport-17-4x100m-relay", title: "4 × 100m Relay (Men & Women)", section: "sports", subGroup: "Relay Events", participationType: "Relay Team (Men & Women)", description: "4 × 100m relay race for Men and Women.", venue: "Athletics Track (Pending Confirmation)", dayIso: "2027-01-09", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "4-athlete relay team." },
  { id: "sport-18-4x400m-relay", title: "4 × 400m Relay (Men & Women)", section: "sports", subGroup: "Relay Events", participationType: "Relay Team (Men & Women)", description: "4 × 400m relay race for Men and Women.", venue: "Athletics Track (Pending Confirmation)", dayIso: "2027-01-09", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "4-athlete relay team." },
  ...["Long Jump", "High Jump", "Triple Jump"].map((j) => ({
    id: `sport-${slugify(j)}`,
    title: j,
    section: "sports" as const,
    subGroup: "Jumping Events",
    participationType: "Individual",
    description: `Official COLOURS 2027 ${j} athletics competition.`,
    venue: "Athletics Field (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending confirmation",
    eligibility: "Eligibility & schedule pending official confirmation.",
  })),
  ...["Discus Throw", "Shotput"].map((t) => ({
    id: `sport-${slugify(t)}`,
    title: t,
    section: "sports" as const,
    subGroup: "Throwing Events",
    participationType: "Individual",
    description: `Official COLOURS 2027 ${t} athletics competition.`,
    venue: "Athletics Field (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending confirmation",
    eligibility: "Eligibility & schedule pending official confirmation.",
  })),
];

export const OFFICIAL_CULTURAL_EVENTS: OfficialEventItem[] = [
  { id: "cultural-01-singing", title: "Singing (Solo & Group)", section: "culturals", subGroup: "Vocal Music", participationType: "Solo & Group", description: "Vocal music showcase across Solo and Group entries.", venue: "Main Stage / Auditorium (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Exact eligibility preserved from official rulebook when released." },
  { id: "cultural-02-instrumental", title: "Instrumental (Solo & Group)", section: "culturals", subGroup: "Instrumental Music", participationType: "Solo & Group", description: "Live instrumental music competitions in Solo & Group formats.", venue: "Main Stage / Auditorium (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Exact eligibility preserved from official rulebook when released." },
  { id: "cultural-03-skit-drama", title: "Skit / Drama (Group)", section: "culturals", subGroup: "Theatre & Stage", participationType: "Group", description: "Group theatre, skit, and dramatic storytelling performance.", venue: "Auditorium (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Exact eligibility preserved from official rulebook when released." },
  { id: "cultural-04-dance-classical", title: "Dance – Classical (Solo & Group)", section: "culturals", subGroup: "Classical Dance", participationType: "Solo & Group", description: "Traditional classical dance forms in Solo and Group formats.", venue: "Main Stage (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Exact eligibility preserved from official rulebook when released." },
  { id: "cultural-05-dance-western-hiphop", title: "Dance – Western / Hip-Hop", section: "culturals", subGroup: "Western & Street Dance", participationType: "Western / Hip-Hop", description: "Energetic Western & Hip-Hop choreography showcase.", venue: "Main Stage (Pending Confirmation)", dayIso: "2027-01-09", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending confirmation", eligibility: "Exact eligibility preserved from official rulebook when released." },
];

export const OFFICIAL_CREO_EVENTS: OfficialEventItem[] = [
  { id: "creo-01-spot-photography", title: "Spot Photography (Group)", section: "creo", subGroup: "Creative Arts", participationType: "Group", description: "Capture authentic moments across campus under live festival themes.", venue: "Campus Grounds (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-02-sahityam", title: "Sahityam (Solo)", section: "creo", subGroup: "Literary Arts", participationType: "Solo", description: "Solo literary & creative writing expression competition.", venue: "Academic Hall (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-03-mehendi", title: "Mehendi (Solo)", section: "creo", subGroup: "Design Craft", participationType: "Solo", description: "Solo artistic mehendi design challenge.", venue: "Creo Arena (Pending Confirmation)", dayIso: "2027-01-07", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-04-spot-painting", title: "Spot Painting (Solo)", section: "creo", subGroup: "Fine Arts", participationType: "Solo", description: "On-spot live painting competition.", venue: "Creo Arena (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-05-movie-making", title: "Movie Making (Group)", section: "creo", subGroup: "Film & Media", participationType: "Group", description: "Group short film creation & visual narrative challenge.", venue: "Auditorium / Screening Room (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-06-fashion-show", title: "Fashion Show (Solo)", section: "creo", subGroup: "Runway & Styling", participationType: "Solo", description: "Solo fashion styling & runway presentation.", venue: "Main Stage (Pending Confirmation)", dayIso: "2027-01-08", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-07-rangoli", title: "Rangoli (Group)", section: "creo", subGroup: "Traditional Art", participationType: "Group", description: "Collaborative campus rangoli floor-art showcase.", venue: "Courtyard (Pending Confirmation)", dayIso: "2027-01-09", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-08-dumb-charades", title: "Dumb Charades (Group)", section: "creo", subGroup: "Interactive Teams", participationType: "Group", description: "High-energy team guessing & mime competition.", venue: "Seminar Hall (Pending Confirmation)", dayIso: "2027-01-09", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
  { id: "creo-09-treasure-hunt", title: "Treasure Hunt (Group)", section: "creo", subGroup: "Campus Quest", participationType: "Group", description: "Campus clue hunt testing teamwork and speed.", venue: "Aditya University Campus (Pending Confirmation)", dayIso: "2027-01-09", startTime: "Pending", endTime: "Pending", timingConfirmed: false, feeInfo: "Pending official confirmation", eligibility: "Timings, deadlines & fees not yet confirmed." },
];
