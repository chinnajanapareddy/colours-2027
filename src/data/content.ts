import type { StrandId } from "./strands";

export const OFFICIAL = "https://colours.adityauniversity.in/";
export const HELPLINE = { label: "+91 99897 76661", href: "tel:+919989776661" };
export const DIRECTIONS = "https://www.google.com/maps/search/?api=1&query=Aditya+University+Surampalem";

export const NIGHTS = [
  {
    event: "bandnight",
    photo: 38780313,
    alt: "Crowd facing a festival stage lit in amber",
    line: "Campus bands open and guests close. Stand near the front if you know the words.",
  },
  {
    event: "dj",
    photo: 37790569,
    alt: "Raised hands in silhouette against blue and pink stage lights",
    line: "The fashion show clears the stage at eight. The floor opens fifteen minutes later.",
  },
  {
    event: "starnight",
    photo: 3052306,
    alt: "Pink fireworks bursting over a festival crowd at night",
    line: "Prizes first, then the closing concert. The headliner is announced closer to the day.",
  },
];

export interface Pass {
  id: "day" | "three" | "crew";
  name: string;
  price: number;
  people: number;
  line: string;
  includes: string[];
}

/** Sample pricing. Confirm with the organising committee before launch. */
export const PASSES: Pass[] = [
  {
    id: "day",
    name: "One day",
    price: 199,
    people: 1,
    line: "Pick your day and see everything on it.",
    includes: ["Every event and final that day", "Main Stage show that night", "Food Street and the flea market"],
  },
  {
    id: "three",
    name: "All three days",
    price: 449,
    people: 1,
    line: "Thursday’s first whistle to Saturday’s last song.",
    includes: ["Every event, all three days", "Band night, DJ night and Star night", "Leave and come back as often as you like", "One wristband, collected once"],
  },
  {
    id: "crew",
    name: "Crew of ten",
    price: 3990,
    people: 10,
    line: "One of you books. All ten walk in.",
    includes: ["Ten three-day passes", "Works out to ₹399 each", "Collect all ten at the help desk"],
  },
];

export interface Voice {
  quote: string;
  name: string;
  who: string;
  strand: StrandId;
  photo?: number;
  alt?: string;
}

/** Sample quotes. Replace with real ones, with permission, before launch. */
export const VOICES: Voice[] = [
  {
    quote: "We waited in the wings for two hours in full costume. Then the music started and the whole hall was singing louder than the speakers.",
    name: "Harika",
    who: "Third year, ECE",
    strand: "dance",
    photo: 28489406,
    alt: "Classical dancers in bright silk costumes waiting for their turn on stage",
  },
  {
    quote: "We lost the volleyball semi by two points. Four hundred people still walked us to the biryani like we had won it.",
    name: "Sai Teja",
    who: "Second year, Mechanical",
    strand: "sport",
    photo: 35887578,
    alt: "Volleyball match on a red-earth court, seen through the net",
  },
  {
    quote: "My rangoli took five hours. My mother stayed on video call for four of them, giving instructions.",
    name: "Sravani",
    who: "First year, BCA",
    strand: "art",
    photo: 10147068,
    alt: "Young woman kneeling on the floor colouring a rangoli",
  },
  {
    quote: "Six of us drove down from Vizag with no plan at all and missed half of it. This time there is a plan.",
    name: "Nikhil",
    who: "Visitor from Visakhapatnam",
    strand: "fiesta",
    photo: 37470683,
    alt: "Three friends in silk sarees laughing together outdoors",
  },
  {
    quote: "I teach thermodynamics. On the second night my students taught me the hook step. I have asked them to delete the video.",
    name: "Dr. Lakshmi",
    who: "Faculty",
    strand: "music",
    photo: 35319641,
    alt: "Phone held up to film a stage glowing pink and orange",
  },
];

export const JOURNEYS = [
  { place: "Samalkot Junction", km: 15, how: "Nearest railway station, on the Howrah to Chennai line" },
  { place: "Kakinada", km: 35, how: "By road along the ADB Road" },
  { place: "Rajahmundry", km: 35, how: "By road along the ADB Road, with the nearest airport" },
];

export const FAQ = [
  {
    q: "I don’t study at Aditya. Can I come?",
    a: "Yes. COLOURS is a national-level youth festival, so students from other colleges, faculty, families and friends are all welcome. Bring a photo ID to the gate.",
  },
  {
    q: "How do I compete in something?",
    a: "Register on the official portal for each event you want to enter. Reach the venue 30 minutes before the start and carry your college ID card. The judges’ decision is final.",
  },
  {
    q: "What is there to win?",
    a: "A prize pool of ₹10 lakh, shared across culturals, sports and creo. Prizes are given out on the Main Stage on Saturday evening.",
  },
  {
    q: "Is there somewhere to stay?",
    a: "If you are competing from out of town, ask for accommodation while you register on the official portal. Everyone else should book in Kakinada or Rajahmundry.",
  },
  {
    q: "Is the campus accessible?",
    a: "The university has ramps, lifts, tactile signs and accessible washrooms. The help desk near the Main Gate can point you to step-free routes on the day.",
  },
  {
    q: "What if someone gets hurt or lost?",
    a: "First aid is beside the Main Stage, and the campus medical centre and ambulance run round the clock. Lost people and lost property both go to the help desk.",
  },
];
