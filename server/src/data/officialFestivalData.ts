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
}

export interface OfficialEventSeed {
  id: string;
  title: string;
  section: "sports" | "culturals" | "creo";
  subGroup: string;
  participationType: string;
  description: string;
  venue: string;
  dayIso: string;
  startTime: string;
  endTime: string;
  timingConfirmed: boolean;
  feeInfo: string;
  eligibility: string;
}

export const OFFICIAL_FESTIVAL_INFO = {
  id: "colours-2027",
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

function foodImageForName(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("biryani") || n.includes("haleem") || n.includes("ragi") || n.includes("bamboo") || n.includes("seafood") || n.includes("fried chicken") || n.includes("tandoori") || n.includes("kerala")) {
    return "/img/biryani.jpg";
  }
  if (n.includes("momo") || n.includes("manchurian") || n.includes("noodle") || n.includes("fried rice") || n.includes("korean") || n.includes("soups") || n.includes("veg starters")) {
    return "/img/momos.jpg";
  }
  if (n.includes("dosa") || n.includes("tiffin") || n.includes("chapathi") || n.includes("roti")) {
    return "/img/dosa.jpg";
  }
  if (n.includes("chaat") || n.includes("bajji") || n.includes("pav") || n.includes("fries")) {
    return "/img/chaat.jpg";
  }
  if (n.includes("pizza") || n.includes("omelette")) {
    return "/img/pizza.jpg";
  }
  if (n.includes("roll") || n.includes("shawarma")) {
    return "/img/rolls.jpg";
  }
  if (n.includes("ice cream") || n.includes("chocolate") || n.includes("dessert") || n.includes("bakery") || n.includes("peechumittai") || n.includes("bobbatlu") || n.includes("kulfi") || n.includes("putharekulu") || n.includes("jalebi") || n.includes("ice crush") || n.includes("waffle") || n.includes("fire paan")) {
    return "/img/desserts.jpg";
  }
  return "/img/drinks.jpg";
}

const RAW_FOOD_CATEGORIES: string[] = [
  "Biryani",
  "Cool Drinks",
  "Fried Rice",
  "Chaat & Pani Puri",
  "Ice Cream",
  "Manchurian",
  "Chocolate Fountain",
  "Juice Point",
  "Rolls & Frankies",
  "Haleem",
  "Fried Chicken",
  "Tandoori",
  "Bajji & Samosa",
  "Momos",
  "Milk Items",
  "Bamboo Chicken",
  "Seafood",
  "Desserts",
  "Fruits & Coconut",
  "Shawarma",
  "Bakery Products",
  "Dosa",
  "Soups",
  "Tiffins",
  "Bread Omelette & Egg Kulfi",
  "Chapathi & Pulka",
  "French Fries & Spring Potato",
  "Peechumittai",
  "Coffee & Tea",
  "Noodles",
  "Sugarcane Juice",
  "Kerala Specials",
  "Live Bobbatlu",
  "Pizza",
  "Roti",
  "Fire Paan",
  "Veg Starters",
  "Pav Bhaji & Vada Pav",
  "Kulfi",
  "Live Putharekulu",
  "Jalebi",
  "Ice Crush",
  "Ragi Sangati & Natu Kodi Pulusu",
  "Waffles",
  "Korean Cuisine",
];

const RAW_GAME_CATEGORIES: string[] = [
  "Jukebox",
  "Tattoo",
  "Scary House",
  "Photo Shoot",
  "Glass Ball",
  "AR & VR",
  "Gun Shooting",
  "Lucky Six",
  "Flower Nursery",
  "Hair Style & Nail Art",
  "Darts",
  "Fish Spa",
  "Ring Game",
  "Bottle Up",
  "Horn & Balloon",
  "Melody Hub",
  "Mystery Box Game",
  "Ping Pong",
  "Wood Art",
  "Buzz Wire",
  "Bouncing Ball",
  "Catch the Stick",
  "Archery",
  "Graphology",
  "Slow Biking",
];

export const PROHIBITED_GAME_NAMES = ["Dice", "Cards", "Lucky 7", "Colour Ball"] as const;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const OFFICIAL_FOOD_CATEGORIES: OfficialCategorySeed[] = RAW_FOOD_CATEGORIES.map((name, i) => ({
  id: `food-${String(i + 1).padStart(2, "0")}-${slugify(name)}`,
  name,
  short: name.length > 22 ? name.slice(0, 20) + "…" : name,
  section: "food",
  officialNumber: i + 1,
  image: foodImageForName(name),
  blurb: `Official Fete Food Auction Category #${i + 1}: ${name}`,
  isSelectable: true,
  isProhibited: false,
}));

export const OFFICIAL_GAME_CATEGORIES: OfficialCategorySeed[] = RAW_GAME_CATEGORIES.map((name, i) => ({
  id: `game-${String(i + 1).padStart(2, "0")}-${slugify(name)}`,
  name,
  short: name.length > 22 ? name.slice(0, 20) + "…" : name,
  section: "games",
  officialNumber: i + 1,
  image: "/img/drinks.jpg",
  blurb: `Official Fete Game Auction Category #${i + 1}: ${name}`,
  isSelectable: true,
  isProhibited: false,
}));

export const PROHIBITED_GAME_CATEGORIES: OfficialCategorySeed[] = PROHIBITED_GAME_NAMES.map((name, i) => ({
  id: `prohibited-${slugify(name)}`,
  name,
  short: name,
  section: "prohibited",
  officialNumber: i + 1,
  image: "/img/chaat.jpg",
  blurb: `Prohibited game (${name}) — disallowed under official COLOURS 2027 auction guidelines.`,
  isSelectable: false,
  isProhibited: true,
}));

export const LEGACY_CATEGORY_TO_OFFICIAL_FOOD: Record<string, string[]> = {
  biryani: ["food-01-biryani"],
  momos: ["food-14-momos", "food-30-noodles"],
  "south-indian": ["food-22-dosa", "food-24-tiffins"],
  chaat: ["food-04-chaat-pani-puri", "food-13-bajji-samosa"],
  "fast-food": ["food-34-pizza", "food-27-french-fries-spring-potato"],
  rolls: ["food-09-rolls-frankies", "food-12-tandoori"],
  desserts: ["food-18-desserts", "food-39-kulfi", "food-44-waffles"],
  beverages: ["food-29-coffee-tea", "food-02-cool-drinks", "food-15-milk-items"],
};

export const OFFICIAL_SPORTS_EVENTS: OfficialEventSeed[] = [
  // Team & Individual (10)
  {
    id: "sport-01-football-men",
    title: "Football (Men)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Team (Men)",
    description: "Official COLOURS 2027 men's inter-collegiate football tournament at Aditya University.",
    venue: "University Sports Complex (Pending Exact Ground Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Registered college athletes; official rulebook details pending release.",
  },
  {
    id: "sport-02-volleyball-men",
    title: "Volleyball (Men)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Team (Men)",
    description: "Official COLOURS 2027 men's volleyball championship.",
    venue: "University Sports Complex (Pending Exact Court Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Registered college athletes.",
  },
  {
    id: "sport-03-basketball",
    title: "Basketball (Men & Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Team (Men & Women)",
    description: "Men's and Women's basketball competition at COLOURS 2027.",
    venue: "University Basketball Court (Pending Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Separate Men & Women divisions.",
  },
  {
    id: "sport-04-kabaddi",
    title: "Kabaddi (Men & Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Team (Men & Women)",
    description: "Inter-university Kabaddi championship for Men and Women.",
    venue: "Sports Grounds (Pending Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Men & Women categories.",
  },
  {
    id: "sport-05-kho-kho",
    title: "Kho-Kho (Men & Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Team (Men & Women)",
    description: "Official Kho-Kho tournament for Men & Women.",
    venue: "Sports Grounds (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Men & Women categories.",
  },
  {
    id: "sport-06-throwball-women",
    title: "Throwball (Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Team (Women)",
    description: "Women's Throwball tournament at COLOURS 2027.",
    venue: "Sports Grounds (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Women teams.",
  },
  {
    id: "sport-07-table-tennis-singles",
    title: "Table Tennis Singles (Men & Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Singles (Men & Women)",
    description: "Indoor Table Tennis Singles tournament for Men and Women.",
    venue: "Indoor Arena (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Singles (Men & Women).",
  },
  {
    id: "sport-08-chess",
    title: "Chess (Men & Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Individual (Men & Women)",
    description: "Strategic Chess tournament for Men & Women at COLOURS 2027.",
    venue: "Indoor Hall (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Men & Women categories.",
  },
  {
    id: "sport-09-tennikoit-singles-women",
    title: "Tennikoit Singles (Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Singles (Women)",
    description: "Women's Tennikoit Singles event.",
    venue: "Sports Grounds (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Women Singles.",
  },
  {
    id: "sport-10-badminton-singles",
    title: "Badminton Singles (Men & Women)",
    section: "sports",
    subGroup: "Team & Individual Sports",
    participationType: "Singles (Men & Women)",
    description: "Badminton Singles championship for Men and Women.",
    venue: "Indoor Badminton Courts (Pending Confirmation)",
    dayIso: "2027-01-09",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Men & Women Singles.",
  },
  // Running Events (6)
  ...[
    ["sport-11-100m", "100m", "Track Event"],
    ["sport-12-200m", "200m", "Track Event"],
    ["sport-13-400m", "400m", "Track Event"],
    ["sport-14-800m", "800m", "Track Event"],
    ["sport-15-1500m", "1500m", "Track Event"],
    ["sport-16-5km-cross-country", "5 Km Cross Country (Men & Women)", "Men & Women"],
  ].map(([id, title, participationType]) => ({
    id,
    title,
    section: "sports" as const,
    subGroup: "Running Events",
    participationType,
    description: `Official COLOURS 2027 running athletics event: ${title}.`,
    venue: "Athletics Track (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Official athletics eligibility pending confirmation.",
  })),
  // Relay Events (2)
  {
    id: "sport-17-4x100m-relay",
    title: "4 × 100m Relay (Men & Women)",
    section: "sports",
    subGroup: "Relay Events",
    participationType: "Relay Team (Men & Women)",
    description: "4 × 100m track relay competition for Men and Women.",
    venue: "Athletics Track (Pending Confirmation)",
    dayIso: "2027-01-09",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "4-member relay teams.",
  },
  {
    id: "sport-18-4x400m-relay",
    title: "4 × 400m Relay (Men & Women)",
    section: "sports",
    subGroup: "Relay Events",
    participationType: "Relay Team (Men & Women)",
    description: "4 × 400m track relay competition for Men and Women.",
    venue: "Athletics Track (Pending Confirmation)",
    dayIso: "2027-01-09",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "4-member relay teams.",
  },
  // Jumping Events (3)
  ...[
    ["sport-19-long-jump", "Long Jump"],
    ["sport-20-high-jump", "High Jump"],
    ["sport-21-triple-jump", "Triple Jump"],
  ].map(([id, title]) => ({
    id,
    title,
    section: "sports" as const,
    subGroup: "Jumping Events",
    participationType: "Individual",
    description: `Official COLOURS 2027 athletics jumping event: ${title}.`,
    venue: "Athletics Field (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Official athletics eligibility pending confirmation.",
  })),
  // Throwing Events (2)
  ...[
    ["sport-22-discus-throw", "Discus Throw"],
    ["sport-23-shotput", "Shotput"],
  ].map(([id, title]) => ({
    id,
    title,
    section: "sports" as const,
    subGroup: "Throwing Events",
    participationType: "Individual",
    description: `Official COLOURS 2027 athletics throwing event: ${title}.`,
    venue: "Athletics Field (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official registration schedule",
    eligibility: "Official athletics eligibility pending confirmation.",
  })),
];

export const OFFICIAL_CULTURAL_EVENTS: OfficialEventSeed[] = [
  {
    id: "cultural-01-singing",
    title: "Singing (Solo & Group)",
    section: "culturals",
    subGroup: "Vocal Music",
    participationType: "Solo & Group",
    description: "Vocal music performances across solo and group categories at COLOURS 2027.",
    venue: "Main Stage / Auditorium (Pending Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official confirmation",
    eligibility: "Eligibility details will be updated upon official cultural rulebook release.",
  },
  {
    id: "cultural-02-instrumental",
    title: "Instrumental (Solo & Group)",
    section: "culturals",
    subGroup: "Instrumental Music",
    participationType: "Solo & Group",
    description: "Live instrumental music competitions in Solo & Group formats.",
    venue: "Main Stage / Auditorium (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official confirmation",
    eligibility: "Eligibility details will be updated upon official cultural rulebook release.",
  },
  {
    id: "cultural-03-skit-drama",
    title: "Skit / Drama (Group)",
    section: "culturals",
    subGroup: "Theatre & Stage",
    participationType: "Group",
    description: "Group theatre, skit, and stage drama performances.",
    venue: "Auditorium / Open Stage (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official confirmation",
    eligibility: "Eligibility details will be updated upon official cultural rulebook release.",
  },
  {
    id: "cultural-04-dance-classical",
    title: "Dance – Classical (Solo & Group)",
    section: "culturals",
    subGroup: "Classical Dance",
    participationType: "Solo & Group",
    description: "Traditional & classical Indian dance performances in Solo and Group divisions.",
    venue: "Main Stage (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official confirmation",
    eligibility: "Eligibility details will be updated upon official cultural rulebook release.",
  },
  {
    id: "cultural-05-dance-western-hiphop",
    title: "Dance – Western / Hip-Hop",
    section: "culturals",
    subGroup: "Western & Street Dance",
    participationType: "Solo / Group (Pending Rulebook)",
    description: "High-energy Western and Hip-Hop dance performances at the COLOURS 2027 cultural showcase.",
    venue: "Main Stage (Pending Confirmation)",
    dayIso: "2027-01-09",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official confirmation",
    eligibility: "Eligibility details will be updated upon official cultural rulebook release.",
  },
];

export const OFFICIAL_CREO_EVENTS: OfficialEventSeed[] = [
  {
    id: "creo-01-spot-photography",
    title: "Spot Photography (Group)",
    section: "creo",
    subGroup: "Creative & Fine Arts",
    participationType: "Group",
    description: "On-campus spot photography challenge capturing the energy of COLOURS 2027.",
    venue: "Campus Grounds (Pending Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Group competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-02-sahityam",
    title: "Sahityam (Solo)",
    section: "creo",
    subGroup: "Literary Arts",
    participationType: "Solo",
    description: "Literary & creative writing competition celebrating language and expression.",
    venue: "Academic Block (Pending Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Solo competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-03-mehendi",
    title: "Mehendi (Solo)",
    section: "creo",
    subGroup: "Creative Design",
    participationType: "Solo",
    description: "Intricate traditional and contemporary mehendi art contest.",
    venue: "Creo Zone (Pending Confirmation)",
    dayIso: "2027-01-07",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Solo competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-04-spot-painting",
    title: "Spot Painting (Solo)",
    section: "creo",
    subGroup: "Fine Arts",
    participationType: "Solo",
    description: "On-the-spot painting competition based on festival themes.",
    venue: "Creo Zone (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Solo competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-05-movie-making",
    title: "Movie Making (Group)",
    section: "creo",
    subGroup: "Visual Storytelling",
    participationType: "Group",
    description: "Short filmmaking and visual storytelling competition for student crews.",
    venue: "Screening Hall (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Group competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-06-fashion-show",
    title: "Fashion Show (Solo)",
    section: "creo",
    subGroup: "Style & Runway",
    participationType: "Solo",
    description: "Solo runway and costume design showcase at COLOURS 2027.",
    venue: "Main Stage (Pending Confirmation)",
    dayIso: "2027-01-08",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Solo competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-07-rangoli",
    title: "Rangoli (Group)",
    section: "creo",
    subGroup: "Traditional Arts",
    participationType: "Group",
    description: "Team rangoli design showcase celebrating colour and craft.",
    venue: "Campus Courtyard (Pending Confirmation)",
    dayIso: "2027-01-09",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Group competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-08-dumb-charades",
    title: "Dumb Charades (Group)",
    section: "creo",
    subGroup: "Stage & Quiz",
    participationType: "Group",
    description: "Fast-paced team miming & guessing competition.",
    venue: "Seminar Hall (Pending Confirmation)",
    dayIso: "2027-01-09",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Group competition; timings & fee pending official confirmation.",
  },
  {
    id: "creo-09-treasure-hunt",
    title: "Treasure Hunt (Group)",
    section: "creo",
    subGroup: "Campus Quest",
    participationType: "Group",
    description: "Campus-wide team clue solving & treasure hunt adventure.",
    venue: "Aditya University Campus (Pending Confirmation)",
    dayIso: "2027-01-09",
    startTime: "Pending",
    endTime: "Pending",
    timingConfirmed: false,
    feeInfo: "Pending official Creo circular",
    eligibility: "Group competition; timings & fee pending official confirmation.",
  },
];

export const ALL_OFFICIAL_CATEGORIES: OfficialCategorySeed[] = [
  ...OFFICIAL_FOOD_CATEGORIES,
  ...OFFICIAL_GAME_CATEGORIES,
  ...PROHIBITED_GAME_CATEGORIES,
];

export const ALL_OFFICIAL_EVENTS: OfficialEventSeed[] = [
  ...OFFICIAL_SPORTS_EVENTS,
  ...OFFICIAL_CULTURAL_EVENTS,
  ...OFFICIAL_CREO_EVENTS,
];
