import type { Day } from "@/lib/time";
import type { PlaceId } from "./places";
import type { StrandId } from "./strands";

export type EventKind = "Competition" | "Show" | "Join in";

export interface FestEvent {
  id: string;
  title: string;
  strand: StrandId;
  day: Day;
  /** Minutes after midnight. */
  start: number;
  end: number;
  place: PlaceId;
  room?: string;
  kind: EventKind;
  format: string;
  blurb: string;
  /** Open for hours; you only need a slot inside the window. */
  dropIn?: boolean;
  headline?: boolean;
}

const at = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};

type Extra = Partial<Pick<FestEvent, "room" | "dropIn" | "headline">>;

const ev = (
  id: string,
  title: string,
  strand: StrandId,
  day: Day,
  start: string,
  end: string,
  place: PlaceId,
  kind: EventKind,
  format: string,
  blurb: string,
  extra: Extra = {},
): FestEvent => ({ id, title, strand, day, start: at(start), end: at(end), place, kind, format, blurb, ...extra });

/**
 * Modelled on the schedule published for COLOURS 2025, moved to 7, 8 and 9 January.
 * Replace with the final 2027 timetable when it is signed off.
 */
export const EVENTS: FestEvent[] = [
  // Thursday 7 January
  ev("run5k", "5 km cross-country", "sport", 1, "8:00", "9:15", "kl-rao-ground", "Competition", "Solo", "Out along the main avenue, round the hostels and back. Start early, it warms up fast."),
  ev("football1", "Football, group stage", "sport", 1, "9:00", "12:30", "bped-ground", "Competition", "Team of 11", "Short halves and a knockout after the groups, so a slow start is expensive."),
  ev("sprints", "100 m and 200 m", "sport", 1, "9:30", "11:30", "kl-rao-ground", "Competition", "Solo", "Heats first, finals straight after. The finish line is the best place to stand."),
  ev("solo", "Solo dance", "dance", 1, "10:00", "13:00", "visves", "Competition", "Solo", "Classical before noon, western after.", { room: "011" }),
  ev("photo", "Spot photography", "art", 1, "10:00", "13:00", "ratan", "Competition", "Solo", "The theme is announced at ten. After that you have three hours and the whole campus.", { room: "210" }),
  ev("sahityam", "Sahityam", "art", 1, "10:00", "12:00", "ratan", "Competition", "Solo", "Telugu poetry and prose, written on the spot and read aloud to the room.", { room: "212" }),
  ev("mehandi", "Mehandi", "art", 1, "10:00", "12:30", "ramanujan", "Competition", "Solo", "Both palms, two and a half hours. Bring your own cones.", { room: "111" }),
  ev("instrumental", "Instrumental", "music", 1, "10:30", "13:00", "ramanujan", "Competition", "Solo", "Veena, violin, flute, keys, cajón. Anything that does not need words.", { room: "005" }),
  ev("chess", "Chess, opening rounds", "sport", 1, "10:00", "13:30", "ramanb", "Competition", "Solo", "The quietest room on campus, by some distance.", { room: "003" }),
  ev("kabaddi1", "Kabaddi, league", "sport", 1, "10:00", "13:00", "raman-ground", "Competition", "Team of 7", "League matches back to back. Come early if you want to see over anyone."),
  ev("flea1", "Flea market", "fiesta", 1, "11:00", "20:00", "mango-park", "Join in", "Open to all", "Student-run tables with thrifted shirts, prints, plants and handmade jewellery.", { dropIn: true }),
  ev("games1", "Carnival games", "fiesta", 1, "12:00", "20:00", "mango-park", "Join in", "Open to all", "Ring toss, a dunk tank and a strength tester that has never been kind to anyone.", { dropIn: true }),
  ev("duet", "Duet dance", "dance", 1, "14:00", "16:30", "ratan", "Competition", "Team of 2", "Pairs only. Judges look for timing before tricks.", { room: "006" }),
  ev("khokho", "Kho-kho", "sport", 1, "14:00", "16:30", "raman-ground", "Competition", "Team of 9", "Nine a side and no time to think."),
  ev("mirchi", "Mirchi challenge", "food", 1, "16:30", "17:15", "food-street", "Join in", "Open to all", "Five bajjis, one chilli in each, no water until you finish."),
  ev("openmic", "Open mic", "fiesta", 1, "16:00", "17:40", "mango-park", "Join in", "Open to all", "Put your name on the board by four. Poems, covers, jokes and confessions."),
  ev("opening", "Opening ceremony", "stage", 1, "18:00", "18:45", "main-stage", "Show", "Everyone", "Lamp lighting, a short welcome and the first dance of the festival."),
  ev("bandnight", "Band night", "music", 1, "19:00", "21:30", "main-stage", "Show", "Everyone", "Campus bands open and guests close. Bring people who know the words.", { headline: true }),

  // Friday 8 January
  ev("volley", "Volleyball", "sport", 2, "9:00", "12:30", "kl-rao-ground", "Competition", "Team of 6", "Best of three sets, with the finals done before lunch."),
  ev("football2", "Football, semi-finals", "sport", 2, "9:30", "12:00", "bped-ground", "Competition", "Team of 11", "Two matches for two places in Saturday’s final."),
  ev("singing", "Singing", "music", 2, "10:00", "13:30", "ramanujan", "Competition", "Solo", "Telugu, Hindi, English or whichever language you sing best in.", { room: "005" }),
  ev("painting", "Spot painting", "art", 2, "10:00", "13:00", "klrao", "Competition", "Solo", "One sheet, one theme, three hours. Paper is provided, paint is not.", { room: "406" }),
  ev("film", "Short film screenings", "art", 2, "10:00", "13:30", "ratan", "Competition", "Team", "Student films under eight minutes, shown back to back with the makers in the room.", { room: "210" }),
  ev("mime", "Mime", "stage", 2, "10:00", "11:45", "newton", "Competition", "Team of 6", "Teams draw a theme on the day and tell it without a word.", { room: "201" }),
  ev("mimicry", "Mimicry", "stage", 2, "10:00", "11:15", "cotton", "Competition", "Solo", "Film stars, politicians, birds and at least one scooter.", { room: "208" }),
  ev("tt", "Table tennis singles", "sport", 2, "10:00", "13:00", "ramanb", "Competition", "Solo", "Men’s and women’s singles, best of five.", { room: "005" }),
  ev("flea2", "Flea market", "fiesta", 2, "11:00", "20:00", "mango-park", "Join in", "Open to all", "Day two of the student market. The good shirts go early.", { dropIn: true }),
  ev("vr", "VR arcade", "fiesta", 2, "11:00", "18:00", "mango-park", "Join in", "Open to all", "Ten minutes a headset. Quietest just after lunch.", { dropIn: true }),
  ev("skits", "Skits", "stage", 2, "11:30", "13:30", "cotton", "Competition", "Team of 4 to 10", "Ten minutes, up to ten people and one point to make.", { room: "208" }),
  ev("mono", "Mono action", "stage", 2, "12:00", "13:30", "newton", "Competition", "Solo", "One actor, several characters, no costume changes.", { room: "201" }),
  ev("group", "Group dance", "dance", 2, "14:00", "17:15", "visves", "Competition", "Team of 6 to 15", "The one everybody queues for. Doors open at half past one.", { room: "011", headline: true }),
  ev("jumps", "Long, high and triple jump", "sport", 2, "14:00", "16:30", "kl-rao-ground", "Competition", "Solo", "All three jumps in one corner, so you can watch without moving."),
  ev("standup", "Stand-up comedy", "stage", 2, "14:30", "16:00", "cotton", "Competition", "Solo", "Five-minute sets. Professors in the front row are fair game.", { room: "208" }),
  ev("kabaddi2", "Kabaddi, semi-finals", "sport", 2, "15:30", "17:00", "raman-ground", "Competition", "Team of 7", "Four teams left. Two go through to Saturday."),
  ev("cookoff", "Hostel cook-off", "food", 2, "16:00", "17:30", "food-street", "Competition", "Team of 3", "Three students, one burner and forty-five minutes."),
  ev("acoustic", "Acoustic hour", "music", 2, "17:00", "18:00", "mango-park", "Show", "Everyone", "One guitar and no stage. Sit on the grass."),
  ev("fashion", "Fashion show", "stage", 2, "18:30", "20:00", "main-stage", "Show", "Everyone", "Modern and ethnic rounds, with plenty of Uppada silk from up the coast.", { headline: true }),
  ev("dj", "DJ night", "music", 2, "20:15", "22:00", "main-stage", "Show", "Everyone", "The floor opens at quarter past eight and closes at ten.", { headline: true }),

  // Saturday 9 January
  ev("rangoli", "Rangoli", "art", 3, "9:00", "12:00", "mango-park", "Competition", "Team of 2", "Squares are chalked by nine. Bring your own colours and something to kneel on.", { headline: true }),
  ev("relay", "Relays", "sport", 3, "9:30", "11:00", "kl-rao-ground", "Competition", "Team of 4", "4×100 m first, then 4×400 m. Listen for the dropped batons."),
  ev("football3", "Football final", "sport", 3, "10:00", "11:45", "bped-ground", "Competition", "Team of 11", "One match for the cup."),
  ev("charades", "Dumb charades", "fiesta", 3, "10:00", "12:00", "ratan", "Competition", "Team of 3", "Film titles only. Pointing at the answer is a foul.", { room: "411" }),
  ev("hunt", "Treasure hunt", "fiesta", 3, "10:00", "13:00", "ramanujan", "Competition", "Team of 4", "Twelve clues and one very long walk. Starts here, ends somewhere else.", { room: "101" }),
  ev("chess3", "Chess final", "sport", 3, "10:00", "12:00", "ramanb", "Competition", "Solo", "The last two boards.", { room: "003" }),
  ev("play", "Student plays", "stage", 3, "10:30", "12:30", "newton", "Competition", "Team", "Two one-act plays, one in Telugu and one in English.", { room: "201" }),
  ev("folk", "Folk dance", "dance", 3, "11:00", "13:00", "visves", "Competition", "Team of 6 to 15", "Dhimsa from Araku, Tappeta Gullu from Srikakulam, Lambadi from everywhere.", { room: "011" }),
  ev("carnival3", "Carnival games", "fiesta", 3, "11:00", "20:00", "mango-park", "Join in", "Open to all", "Your last chance at the ring toss.", { dropIn: true }),
  ev("throws", "Shot put and discus", "sport", 3, "11:15", "13:00", "kl-rao-ground", "Competition", "Solo", "Stand behind the rope. They throw further than you think."),
  ev("bhojanam", "Banana-leaf lunch", "food", 3, "12:30", "14:00", "food-street", "Join in", "Open to all", "A sit-down Godavari lunch served on leaves. Seats go in the order you arrive."),
  ev("basket", "Basketball finals", "sport", 3, "14:00", "16:00", "kl-rao-ground", "Competition", "Team of 5", "Women’s final at two, men’s final at three."),
  ev("kabaddi3", "Kabaddi final", "sport", 3, "14:30", "15:45", "raman-ground", "Competition", "Team of 7", "The match the whole campus stops for.", { headline: true }),
  ev("hiphop", "Hip-hop battle", "dance", 3, "15:00", "17:00", "visves", "Competition", "Solo", "One on one, two rounds each. The crowd breaks ties.", { room: "011" }),
  ev("kites", "Kite hour", "fiesta", 3, "16:00", "17:15", "bped-ground", "Join in", "Open to all", "Sankranti is days away, so the football pitch becomes a kite field."),
  ev("prizes", "Prize distribution", "stage", 3, "17:30", "18:45", "main-stage", "Show", "Everyone", "₹10 lakh across culturals, sports and creo. Stay for your friends’ names too."),
  ev("starnight", "Star night", "music", 3, "19:00", "22:00", "main-stage", "Show", "Everyone", "The closing concert. The headliner has not been announced yet.", { headline: true }),
];

export const EVENT = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<string, FestEvent>;
