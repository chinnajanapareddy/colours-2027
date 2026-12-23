import type { StrandId } from "./strands";

export type PlaceId =
  | "gate"
  | "main-stage"
  | "food-street"
  | "kl-rao-ground"
  | "raman-ground"
  | "mango-park"
  | "bped-ground"
  | "visves"
  | "ratan"
  | "ramanujan"
  | "newton"
  | "cotton"
  | "klrao"
  | "ramanb"
  | "help"
  | "aid"
  | "parking"
  | "bus"
  | "water-1"
  | "water-2"
  | "water-3"
  | "wc-1"
  | "wc-2"
  | "wc-3";

export type ServiceIcon = "gate" | "help" | "aid" | "parking" | "bus" | "water" | "wc";

export interface Place {
  id: PlaceId;
  name: string;
  /** Shorter label for the map. */
  label: string;
  kind: "ground" | "hall" | "service";
  x: number;
  y: number;
  /** Pigment for open grounds. */
  strand?: StrandId;
  icon?: ServiceIcon;
  where: string;
  note: string;
}

const ground = (
  id: PlaceId,
  name: string,
  label: string,
  x: number,
  y: number,
  strand: StrandId,
  where: string,
  note: string,
): Place => ({ id, name, label, kind: "ground", x, y, strand, where, note });

const hall = (id: PlaceId, name: string, label: string, x: number, y: number, where: string, note: string): Place => ({
  id,
  name,
  label,
  kind: "hall",
  x,
  y,
  where,
  note,
});

const service = (id: PlaceId, name: string, x: number, y: number, icon: ServiceIcon, where: string, note: string): Place => ({
  id,
  name,
  label: name,
  kind: "service",
  x,
  y,
  icon,
  where,
  note,
});

export const PLACES: Place[] = [
  ground("main-stage", "Main Stage", "Main Stage", 26, 84, "music", "Kakinada Buses Ground", "The opening ceremony, the fashion show and all three night shows happen here."),
  ground("food-street", "Food Street", "Food Street", 158, 182, "food", "Rajahmundry Buses Ground", "All eleven stalls, with shared tables in the middle."),
  ground("kl-rao-ground", "KL Rao Ground", "KL Rao Ground", -24, 184, "sport", "Opposite KL Rao Bhavan", "Track, field, volleyball and basketball."),
  ground("raman-ground", "CV Raman Ground", "CV Raman Ground", -158, -179, "sport", "Beside CV Raman Bhavan", "Kabaddi and kho-kho."),
  ground("bped-ground", "BPEd Ground", "BPEd Ground", 409, -80, "sport", "East side of campus", "Football, and Kite hour on Saturday."),
  ground("mango-park", "Mango Park", "Mango Park", -38, -271, "fiesta", "North of the academic blocks", "Flea market, open mic, carnival games and the rangoli squares."),
  hall("visves", "Visvesvaraya Hall", "Visvesvaraya", -151, -10, "Visvesvaraya Bhavan", "Seminar hall for solo, group and folk dance."),
  hall("ratan", "Ratan Tata Hall", "Ratan Tata", -213, 276, "Ratan Tata Bhavan", "Duets, photography, film and charades."),
  hall("ramanujan", "Ramanujan Hall", "Ramanujan", -162, -272, "Ramanujan Bhavan", "Singing, instrumental and mehandi."),
  hall("newton", "Newton Hall", "Newton", -154, -334, "Newton Bhavan", "Mime, mono action and student plays."),
  hall("cotton", "Cotton Hall", "Cotton", -128, 296, "Cotton Bhavan", "Stand-up, mimicry and skits."),
  hall("klrao", "KL Rao Drawing Hall", "KL Rao", -146, 180, "KL Rao Bhavan", "Spot painting."),
  hall("ramanb", "CV Raman Bhavan", "CV Raman", -154, -106, "CV Raman Bhavan", "Chess and table tennis."),
  service("gate", "Main Gate", -22, 369, "gate", "ADB Road side", "Passes are checked here. Autos and buses stop outside."),
  service("help", "Help desk", 63, 318, "help", "DOTT building", "Wristbands, lost property and directions."),
  service("aid", "First aid", 141, 79, "aid", "Beside the Main Stage", "Staffed all day. The campus medical centre runs round the clock."),
  service("parking", "Parking", 161, 284, "parking", "Right after the Main Gate", "Two-wheelers and cars."),
  service("bus", "Bus stop", 24, 340, "bus", "Just inside the Main Gate", "Buses towards Samalkot, Kakinada and Rajahmundry."),
  service("water-1", "Water", -71, 225, "water", "KL Rao Ground", "Drinking water. Bring a bottle."),
  service("water-2", "Water", -50, 56, "water", "Main Stage, west side", "Drinking water. Bring a bottle."),
  service("water-3", "Water", -71, -236, "water", "Mango Park", "Drinking water. Bring a bottle."),
  service("wc-1", "Toilets", -112, 126, "wc", "Bill Gates Bhavan, ground floor", "Accessible toilet on the ground floor."),
  service("wc-2", "Toilets", -112, -234, "wc", "Ramanujan Bhavan, ground floor", "Accessible toilet on the ground floor."),
  service("wc-3", "Toilets", 226, 194, "wc", "Beside Food Street", "Nearest to the food stalls."),
];

export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<PlaceId, Place>;
