import art from "@/assets/strands/art.webp";
import dance from "@/assets/strands/dance.webp";
import fiesta from "@/assets/strands/fiesta.webp";
import food from "@/assets/strands/food.webp";
import music from "@/assets/strands/music.webp";
import sport from "@/assets/strands/sport.webp";
import stage from "@/assets/strands/stage.webp";
import type { Letter } from "@/lib/letters";

export type StrandId = "dance" | "food" | "art" | "music" | "sport" | "stage" | "fiesta";

export interface Strand {
  id: StrandId;
  /** The letter of COLOURS this strand owns. */
  letter: Letter;
  name: string;
  /** Name of its colour in Telugu. */
  telugu: string;
  hex: string;
  /** Text colour that stays readable on the pigment. */
  on: string;
  line: string;
  photo: string;
  alt: string;
  focus: string;
}

const INK = "#101114";
const WHITE = "#ffffff";

/** Seven letters, seven colours, seven kinds of thing to do. Order matters. */
export const STRANDS: Strand[] = [
  {
    id: "dance",
    letter: "C",
    name: "Dance",
    telugu: "గులాబి",
    hex: "#c22770",
    on: WHITE,
    line: "Kuchipudi before noon, hip-hop after. Solo, duet, folk and full crews.",
    photo: dance,
    alt: "Kuchipudi dancer in a rani-pink silk costume, one arm raised, against a pink backdrop",
    focus: "50% 30%",
  },
  {
    id: "food",
    letter: "O",
    name: "Food",
    telugu: "పసుపు",
    hex: "#f9b503",
    on: INK,
    line: "One long street of stalls. Start with the punugulu.",
    photo: food,
    alt: "A hand holding up a yellow paper cone of hot punugulu and mirchi bajji against a yellow backdrop",
    focus: "50% 35%",
  },
  {
    id: "art",
    letter: "L",
    name: "Art",
    telugu: "నీలం",
    hex: "#1848c6",
    on: WHITE,
    line: "Rangoli, mehandi, painting, photography and student film.",
    photo: art,
    alt: "A hand pouring a thin stream of blue rangoli powder onto a neat heap against a blue backdrop",
    focus: "50% 55%",
  },
  {
    id: "music",
    letter: "O",
    name: "Music",
    telugu: "ఎరుపు",
    hex: "#cf2d1b",
    on: WHITE,
    line: "Unplugged on the grass by day. The Main Stage by night.",
    photo: music,
    alt: "Young man in red singing into a handheld microphone, eyes closed, against a red backdrop",
    focus: "50% 25%",
  },
  {
    id: "sport",
    letter: "U",
    name: "Sport",
    telugu: "ఆకుపచ్చ",
    hex: "#07853f",
    on: WHITE,
    line: "Kabaddi, football, volleyball, relays and one very quiet chess room.",
    photo: sport,
    alt: "Volleyball player in green, mid-air at the top of a spike, against a green backdrop",
    focus: "50% 40%",
  },
  {
    id: "stage",
    letter: "R",
    name: "Stage",
    telugu: "ఊదా",
    hex: "#693ba4",
    on: WHITE,
    line: "Stand-up, mime, skits, student plays and the fashion show.",
    photo: stage,
    alt: "Model walking in a pleated violet Uppada silk drape against a violet backdrop",
    focus: "50% 18%",
  },
  {
    id: "fiesta",
    letter: "S",
    name: "Fiesta",
    telugu: "నారింజ",
    hex: "#f16110",
    on: INK,
    line: "Flea market, open mic, treasure hunt and a field full of kites.",
    photo: fiesta,
    alt: "Laughing young man in an orange kurta holding a large orange kite over his head",
    focus: "50% 45%",
  },
];

export const STRAND = Object.fromEntries(STRANDS.map((s) => [s.id, s])) as Record<StrandId, Strand>;

/** CSS variables for a strand, so markup can use bg-(--c) and text-(--on). */
export const tint = (id: StrandId) => ({ "--c": STRAND[id].hex, "--on": STRAND[id].on }) as React.CSSProperties;
