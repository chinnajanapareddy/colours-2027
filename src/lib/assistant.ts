import { HELPLINE, OFFICIAL, PASSES } from "@/data/content";
import { EVENTS, type FestEvent } from "@/data/events";
import { PLACE, PLACES, type PlaceId } from "@/data/places";
import { STALLS, type Dish, type Stall } from "@/data/stalls";
import { STRAND, STRANDS, type StrandId } from "@/data/strands";
import { buildPlan, type PlanItem } from "./planner";
import { distanceLabel, walk } from "./route";
import { clock, dayName, festivalNow, span, type Day } from "./time";

/**
 * Rangu, the festival assistant.
 *
 * Runs entirely in the browser: it reads a question, works out the intent, day,
 * time, place, taste and budget, and answers from the festival's own data.
 * `ask` is async on purpose. To put a language model behind it, swap the body for
 * a call to your server and return the same Reply shape.
 */
export interface Reply {
  text: string;
  /** The panel takes on the colour of whatever the answer is about. */
  tone?: StrandId;
  events?: FestEvent[];
  dishes?: { stall: Stall; dish: Dish }[];
  route?: { from: PlaceId; to: PlaceId };
  plan?: string[];
  link?: { label: string; href: string };
  next?: string[];
  memory?: Memory;
}

export interface Memory {
  strands: StrandId[];
  day?: Day;
}

interface Slot {
  from: number;
  to: number;
  label: string;
  /** "evening" and so on, so that we can say "on Friday evening". */
  part?: string;
}

const tidy = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9:₹\s]/g, " ")
    .replace(/\b(mehndi|henna|mehendi)\b/g, "mehandi")
    .replace(/\b(hiphop)\b/g, "hip hop")
    .replace(/\b(kabbadi|kabadi)\b/g, "kabaddi")
    .replace(/\b(standup|stand up)\b/g, "stand up comedy")
    .replace(/\b(movie|movies|films)\b/g, "film")
    .replace(/\b(rangolis|muggu|muggulu)\b/g, "rangoli")
    .replace(/\b(headliner|celebrity|celebrities|guest star|chief guest)\b/g, "star night")
    .replace(/\s+/g, " ")
    .trim()} `;

const DAY_WORDS: [Day, RegExp][] = [
  [1, /\b(thu|thur|thurs|thursday|day 1|day one|first day|7th|jan 7|7 jan\w*)\b/],
  [2, /\b(fri|friday|day 2|day two|second day|8th|jan 8|8 jan\w*)\b/],
  [3, /\b(sat|saturday|day 3|day three|third day|last day|final day|9th|jan 9|9 jan\w*)\b/],
];

const STRAND_WORDS: [StrandId, RegExp][] = [
  ["dance", /\b(danc\w*|kuchipudi|classical|hip hop|folk|duets?|choreo\w*|crews?)\b/],
  ["food", /\b(food|eat\w*|cook\w*|bhojanam)\b/],
  ["art", /\b(arts?|artsy|rangoli|mehandi|paint\w*|photo\w*|film|poetry|poems?|sahityam|creo|creative|literary)\b/],
  ["music", /\b(music\w*|bands?|sing\w*|songs?|concerts?|dj|instrument\w*|guitar|acoustic|star night|gigs?)\b/],
  ["sport", /\b(sports?|sporty|kabaddi|football|soccer|volleyball|basketball|chess|kho|relay|runn?\w*|race|athletics|table tennis|jumps?|shot put|discus|marathon|match(es)?)\b/],
  ["stage", /(?<!main )\bstage\b|\b(comedy|drama|theatre|theater|plays?|skits?|mimes?|mimicry|fashion|ramp|mono|funny|laugh\w*|acting)\b/],
  ["fiesta", /\b(flea|market|shop\w*|carnival|kites?|treasure|hunt|vr|open mic|charades|fiesta|games?)\b/],
];

const PLACE_WORDS: [PlaceId, RegExp][] = [
  ["main-stage", /main ?stage/],
  ["food-street", /food ?(street|court|stalls?|area)/],
  ["kl-rao-ground", /kl ?rao ground/],
  ["raman-ground", /raman ground/],
  ["bped-ground", /bp ?ed( ground)?/],
  ["mango-park", /mango park/],
  ["visves", /visve\w*( hall| bhavan)?/],
  ["ratan", /ratan( tata)?( hall| bhavan)?/],
  ["ramanujan", /ramanujan( hall| bhavan)?/],
  ["newton", /newton( hall| bhavan)?/],
  ["cotton", /cotton( hall| bhavan)?/],
  ["klrao", /kl ?rao( bhavan| hall| drawing hall)?|drawing hall/],
  ["ramanb", /(cv )?raman bhavan/],
  ["gate", /(main )?gate\b|entrance/],
  ["help", /help ?desk/],
  ["aid", /first ?aid/],
  ["parking", /parking/],
  ["bus", /bus stop/],
];

/** Things people use as landmarks even though they are not places. */
const LANDMARKS: [PlaceId, RegExp][] = [
  ["raman-ground", /\b(kabaddi|kho kho)\b/],
  ["bped-ground", /\b(football|kites?)\b/],
  ["ramanb", /\b(chess|table tennis)\b/],
  ["mango-park", /\b(rangoli|flea( market)?|open mic|carnival|vr)\b/],
  ["kl-rao-ground", /\b(volleyball|basketball|relay|athletics)\b/],
  ["visves", /\b(group dance|solo dance|folk dance|dance( hall)?)\b/],
  ["main-stage", /\b(concert|band night|dj( night)?|star night|fashion show)\b/],
  ["cotton", /\b(comedy|skits?|mimicry)\b/],
  ["food-street", /\b(food|biryani|coffee|dosa)\b/],
];

function findPlaces(q: string, soft: boolean): PlaceId[] {
  let rest = q;
  const found: { id: PlaceId; at: number }[] = [];
  for (const [id, re] of soft ? [...PLACE_WORDS, ...LANDMARKS] : PLACE_WORDS) {
    const m = re.exec(rest);
    if (!m || found.some((f) => f.id === id)) continue;
    found.push({ id, at: m.index });
    rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length);
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.id);
}

function toMinutes(h: string, m?: string, ap?: string) {
  let n = Number(h) % 24;
  if (ap === "pm" && n < 12) n += 12;
  else if (ap === "am" && n === 12) n = 0;
  else if (!ap && n < 8) n += 12;
  return n * 60 + Number(m ?? 0);
}

const T = "(\\d{1,2})(?::(\\d\\d))? ?(am|pm)?";

function findSlot(q: string): Slot | null {
  let m = new RegExp(`between ${T} (?:and|to) ${T}`).exec(q);
  if (m) {
    const a = toMinutes(m[1], m[2], m[3]);
    const b = toMinutes(m[4], m[5], m[6]);
    return { from: a, to: b, label: `between ${clock(a)} and ${clock(b)}` };
  }
  m = new RegExp(`\\b(?:after|past|from) ${T}\\b`).exec(q);
  if (m) {
    const a = toMinutes(m[1], m[2], m[3]);
    return { from: a, to: 1440, label: `after ${clock(a)}` };
  }
  m = new RegExp(`\\b(?:before|by|until) ${T}\\b`).exec(q);
  if (m) {
    const b = toMinutes(m[1], m[2], m[3]);
    return { from: 0, to: b, label: `before ${clock(b)}` };
  }
  m = new RegExp(`\\b(?:at|around) ${T}\\b`).exec(q);
  if (m) {
    const a = toMinutes(m[1], m[2], m[3]);
    return { from: a, to: a + 60, label: `around ${clock(a)}` };
  }
  if (/\bmorning\b/.test(q)) return { from: 0, to: 720, label: "in the morning", part: "morning" };
  if (/\bafternoon\b/.test(q)) return { from: 720, to: 1020, label: "in the afternoon", part: "afternoon" };
  if (/\b(evening|tonight|nights?)\b/.test(q) && !/\b(star|band|dj) night\b/.test(q)) return { from: 1050, to: 1440, label: "in the evening", part: "evening" };
  return null;
}

const STOP = new Set("what when where which there have with from that this does show shows event events time times about near find tell going some good best happening want need start starts your into please final day night team open league and the for can how did has was are you get".split(" "));

/** Events whose own name is in the question, best match only. */
function namedEvents(q: string): FestEvent[] {
  const words = new Set(q.trim().split(" ").flatMap((w) => [w, w.replace(/s$/, "")]));
  let best = 0;
  let out: FestEvent[] = [];
  for (const e of EVENTS) {
    const title = tidy(e.title)
      .trim()
      .split(" ")
      .map((w) => (words.has(w) ? w : w.replace(/s$/, "")));
    const strong = title.filter((w) => w.length > 2 && !STOP.has(w) && words.has(w)).length;
    if (!strong && !(/star night|band night|dj night/.test(tidy(e.title)) && q.includes(tidy(e.title)))) continue;
    const score = strong * 2 + title.filter((w) => w.length > 2 && words.has(w) && w !== "and").length;
    if (score > best) {
      best = score;
      out = [e];
    } else if (score === best) out.push(e);
  }
  return out;
}

const DISH_WORDS =
  /\b(biryani|dosa|pesarattu|idli|momos?|rolls?|shawarma|chai|tea|coffee|kulfi|ice cream|juice|sugarcane|soda|coconut|prawns?|fish|seafood|chaat|pani puri|puri|sweets?|dessert|kaja|jalebi|pootharekulu|bajji|punugulu|vada|bonda|egg|chicken|mutton|paneer|spicy|snacks?|breakfast|lunch|dinner|tiffin|cold|drinks?)\b/g;

function findDishes(q: string, diet: "veg" | "nonveg" | null, max: number, limit: number) {
  const wanted = [...new Set((q.match(DISH_WORDS) ?? []).map((w) => w.replace(/s$/, "")))];
  const all = STALLS.flatMap((stall) => stall.menu.map((dish) => ({ stall, dish }))).filter(({ dish }) => (!diet || dish.veg === (diet === "veg")) && dish.price <= max);
  const scored = all.map((x) => {
    const name = x.dish.name.toLowerCase();
    const score = wanted.reduce((n, w) => n + (name.includes(w) ? 3 : 0) + (x.stall.tags.some((t) => t.includes(w)) ? 1 : 0), 0);
    return { ...x, score };
  });
  const hits = wanted.length ? scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score) : [];
  if (hits.length) {
    const top = hits[0].score;
    return { wanted, list: hits.filter((h) => h.score >= Math.max(1, top - 2)).slice(0, limit) };
  }
  if (wanted.length) return { wanted, list: [] };
  // No dish named: one good pick from each stall, so the list has some range.
  const seen = new Set<string>();
  return { wanted, list: all.filter(({ stall }) => !seen.has(stall.id) && seen.add(stall.id)).slice(0, limit) };
}

const DISH_NAMES: Record<string, string> = {
  sweet: "something sweet",
  spicy: "something spicy",
  cold: "something cold",
  snack: "snacks",
  drink: "drinks",
  momo: "momos",
  roll: "rolls",
  prawn: "prawns",
  puri: "pani puri",
  egg: "egg dishes",
};
const MEAL_WORDS = ["breakfast", "lunch", "dinner", "snack", "tiffin"];

/** "chicken biryani", "momos", or "dosa" rather than "dosa and breakfast". */
function craving(wanted: string[]) {
  const dishes = wanted.filter((w) => !MEAL_WORDS.includes(w));
  const pick = (dishes.length ? dishes : wanted).slice(0, 2);
  return pick.length === 1 ? (DISH_NAMES[pick[0]] ?? pick[0]) : pick.join(" ");
}

const nearest = (ids: PlaceId[], from: PlaceId) => [...ids].sort((a, b) => walk(from, a).metres - walk(from, b).metres)[0];

const list = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

const strandNames = (ids: StrandId[]) => list(ids.map((s) => STRAND[s].name.toLowerCase()));

function describeWalk(from: PlaceId, to: PlaceId) {
  const r = walk(from, to);
  const past = r.past.slice(0, 2).map((p) => PLACE[p].name);
  return `${PLACE[to].name} is ${r.minutes} ${r.minutes === 1 ? "minute" : "minutes"} on foot from ${PLACE[from].name} (${distanceLabel(r.metres)})${past.length ? `, going past ${list(past)}` : ""}.`;
}

function answer(raw: string, items: PlanItem[], memory: Memory): Reply {
  const q = tidy(raw);
  const is = (re: RegExp) => re.test(q);
  const now = festivalNow();

  const day =
    DAY_WORDS.find(([, re]) => re.test(q))?.[0] ??
    (now.phase === "during" && is(/\b(today|tonight|now)\b/) ? now.day : now.phase === "during" && is(/\btomorrow\b/) && now.day < 3 ? ((now.day + 1) as Day) : undefined);
  const slot = findSlot(q);
  const plain = q.replace(/food ?(street|court|stalls?|area)/g, " ");
  let strands = STRAND_WORDS.filter(([, re]) => re.test(plain)).map(([id]) => id);
  if (!strands.length && memory.strands.length && is(/^ (and|what about|how about|or) /)) strands = memory.strands;
  const nonveg = is(/\bnon ?veg\w*/);
  const veg = !nonveg && is(/\b(veg|vegetarian|veggie|jain)\b/);
  const priced = /(?:under|below|less than|within|up ?to|max|for)\s*(?:₹|rs|inr)?\s*(\d{2,4})\b|₹\s*(\d{2,4})/.exec(q);
  const max = priced ? Number(priced[1] ?? priced[2]) : is(/\b(cheap|cheapest|budget|broke)\b/) ? 40 : Infinity;
  const remember: Memory = { strands, day };

  if (is(/^ (hi|hello|hey|namaste|namaskaram|hola|yo|good (morning|evening|afternoon)) /) && q.trim().split(" ").length < 4)
    return { text: "Namaste! What are you in the mood for: something to watch, something to eat, or a way to get somewhere?", next: ["What’s on Friday evening?", "Veg food under ₹50", "Plan my Saturday"] };

  if (is(/\b(thanks|thank you|thx|cool|great|awesome|perfect)\b/) && q.trim().split(" ").length < 5)
    return { text: "Any time. I’ll be here all three days.", tone: "sport" };

  if (is(/\b(who are you|your name|what can you do|are you (a |an )?(bot|ai|human|real)|what is rangu|help me)\b/))
    return {
      text: "I’m Rangu, your festival guide. I look things up in the festival timetable, the stall menus and the campus map, and I can build you a plan.",
      tone: "stage",
      next: ["Plan my Saturday around dance", "How do I get to Mango Park?", "When is Star night?"],
    };

  /* Plans */
  if (is(/\b(plan|itinerary|schedule me|fill my|organi[sz]e)\b/) && is(/\b(make|build|plan my|plan a|plan for|plan the|create|suggest|fill|give|itinerary|around|with|need|want)\b/)) {
    const likes = strands.length ? strands : STRANDS.map((s) => s.id);
    const days: Day[] = day ? [day] : [1, 2, 3];
    const keep = items.filter((i) => !days.includes(i.day)).map((i) => i.token);
    const fresh = buildPlan({ likes, pace: is(/\b(packed|full|everything|busy|all of it)\b/) ? "full" : "easy", veg, days });
    return {
      text: `${day ? `Here’s a ${dayName(day)}` : "Here are three days"}${strands.length ? ` built around ${strandNames(strands)}` : " with a bit of everything"}${veg ? ", vegetarian all the way" : ""}. It leaves time to walk between stops and to eat.`,
      tone: strands[0] ?? "fiesta",
      plan: fresh,
      memory: { ...remember, day },
      next: keep.length ? undefined : ["Make it packed", "Is there veg food?"],
    };
  }
  if (is(/\bmake it (packed|full|busy)/))
    return {
      text: "Packed it is. Wear shoes you trust.",
      tone: "music",
      plan: buildPlan({ likes: memory.strands.length ? memory.strands : STRANDS.map((s) => s.id), pace: "full", veg, days: memory.day ? [memory.day] : [1, 2, 3] }),
      memory,
    };
  if (is(/\bmy plan\b|\bwhat have i\b/)) {
    if (!items.length) return { text: "Your plan is empty so far. Tell me what you like and I’ll fill it.", tone: "fiesta", next: ["Plan my Saturday", "Plan three days around music"] };
    const mine = items.filter((i) => !day || i.day === day);
    return { text: `You have ${mine.length} ${mine.length === 1 ? "stop" : "stops"}${day ? ` on ${dayName(day)}` : ""}. First up is ${mine[0]?.title ?? "nothing yet"}${mine[0] ? ` at ${clock(mine[0].start)}, ${dayName(mine[0].day)}` : ""}.`, tone: mine[0]?.strand, link: { label: "Open my plan", href: "#plan" } };
  }

  /* Getting to Surampalem */
  if (is(/\b(train|railway|airport|flight|fly|samalkot|kakinada|rajahmundry|rajamahendravaram|vizag|visakhapatnam|hyderabad|vijayawada|reach (the )?(campus|university|college|venue|surampalem)|get to (campus|surampalem|the university|aditya)|address)\b/))
    return {
      text: "Campus is on the ADB Road in Surampalem, about 35 km from both Kakinada and Rajahmundry. By train, get down at Samalkot Junction, 15 km away. Rajahmundry has the nearest airport.",
      tone: "art",
      link: { label: "Open in Google Maps", href: "https://www.google.com/maps/search/?api=1&query=Aditya+University+Surampalem" },
      next: ["Where do I park?", "Is there somewhere to stay?"],
    };

  const wantsDish = /\b(food|eat|hungry|menu|stalls?|veg|vegetarian|nonveg)\b/.test(plain) || (plain.match(DISH_WORDS)?.length ?? 0) > 0;
  const directions = is(/\b(how (do|can|to|far|long)|directions?|route|way to|walk|distance|navigate|take me|get to|get from|near|nearest|closest|far)\b/);
  const near = findPlaces(q, directions && !is(/\b(kabaddi|football|chess) (final|match)/));

  /* Services */
  const service = (icon: string) => PLACES.filter((p) => p.icon === icon).map((p) => p.id);
  const start = near.find((p) => PLACE[p].kind !== "service") ?? "gate";
  if (is(/\b(toilets?|washrooms?|restrooms?|bathrooms?|loo|wc)\b/)) {
    const to = nearest(service("wc"), start);
    return { text: `The nearest toilets to ${PLACE[start].name} are at ${PLACE[to].where}. ${walk(start, to).minutes} min on foot.`, tone: "art", route: { from: start, to } };
  }
  if (is(/\b(drinking water|water|refill)\b/)) {
    const to = nearest(service("water"), start);
    return { text: `There’s drinking water at ${PLACE[to].where}, ${walk(start, to).minutes} min from ${PLACE[start].name}. Bring a bottle.`, tone: "art", route: { from: start, to } };
  }
  if (is(/\b(doctor|medical|hurt|injur\w*|ambulance|emergency|sick|first ?aid|hospital)\b/))
    return { text: `First aid is beside the Main Stage and is staffed all day. The campus medical centre and ambulance run round the clock. In an emergency call the university on ${HELPLINE.label}.`, tone: "music", route: { from: start === "main-stage" ? "gate" : start, to: "aid" }, link: { label: "Call now", href: HELPLINE.href } };
  if (is(/\b(lost|missing|wristbands?|help ?desk)\b/)) return { text: "Lost property, lost friends and wristbands are all handled at the help desk in the DOTT building, just inside the Main Gate.", tone: "fiesta", route: { from: "gate", to: "help" } };
  if (is(/\b(park my|parking|where.*park (?!ground)|(my|a) (car|bike|scooter))\b/)) return { text: "Parking is just after the Main Gate, on your right, for cars and two-wheelers.", tone: "sport", route: { from: "gate", to: "parking" } };
  if (is(/\bbus(es)?\b/)) return { text: "Buses towards Samalkot, Kakinada and Rajahmundry stop just inside the Main Gate.", tone: "sport", route: { from: "main-stage", to: "bus" } };

  /* Passes and practicalities */
  if (is(/\b(pass|passes|tickets?|entry fee|entry|price of|how much is (it|the fest\w*|colours))\b/) || (is(/\b(how much|cost|price)\b/) && !wantsDish)) {
    const [one, three, crew] = PASSES;
    return { text: `One day is ₹${one.price}, all three days are ₹${three.price}, and a crew of ten is ₹${crew.price.toLocaleString("en-IN")}. Every pass includes the Main Stage show that night.`, tone: "fiesta", link: { label: "See the passes", href: "#passes" } };
  }
  if (is(/\b(stay|accommodation|hostel|hotel|room|sleep)\b/)) return { text: "Competing from out of town? Ask for accommodation while you register on the official portal. Otherwise, book in Kakinada or Rajahmundry, both about 35 km away.", tone: "stage", link: { label: "Official portal", href: OFFICIAL } };
  if (is(/\b(register|registration|participat\w*|take part|sign up|compete|enter a)\b/)) return { text: "Register for each event on the official portal. Be at the venue 30 minutes before it starts and bring your college ID.", tone: "sport", link: { label: "Official portal", href: OFFICIAL } };
  if (is(/\b(prizes?|win|winning|cash|reward)\b/)) return { text: "There’s a ₹10 lakh prize pool across culturals, sports and creo. Prizes are handed out on the Main Stage on Saturday at 5:30 pm.", tone: "food", events: EVENTS.filter((e) => e.id === "prizes") };
  if (is(/\b(wheelchair|accessible|accessibility|ramps?|disab\w*|step free)\b/)) return { text: "The campus has ramps, lifts, tactile signs and accessible washrooms. The help desk near the gate can show you step-free routes.", tone: "art", route: { from: "gate", to: "help" } };
  if (is(/\b(contact|phone|call|helpline|number)\b/)) return { text: `The university helpline is ${HELPLINE.label}.`, tone: "art", link: { label: "Call the helpline", href: HELPLINE.href } };
  if (is(/\b(weather|wear|hot|cold|rain|jacket)\b/) && !wantsDish) return { text: "January here is about 28°C by day and 19°C by night, usually dry. Light clothes, comfortable shoes and one extra layer for the Main Stage.", tone: "food" };
  if (is(/\b(when is (it|colours|the fest\w*)|what dates?|dates|which days|opening time|what time does it (open|start)|gates open)\b/)) return { text: "COLOURS ’27 runs from Thursday 7 to Saturday 9 January 2027. The first event starts at 8 am on Thursday and the last song ends at 10 pm on Saturday.", tone: "dance", next: ["What’s on Thursday morning?", "When is Star night?"] };

  /* Food */
  const foodOnly = wantsDish && (strands.length === 0 || (strands.length === 1 && strands[0] === "food") || directions);
  if (foodOnly && !is(/\b(cook ?off|challenge|bhojanam|banana leaf lunch)\b/)) {
    const { wanted, list: found } = findDishes(plain, veg ? "veg" : nonveg ? "nonveg" : null, max, 4);
    const cap = max < Infinity ? ` at ₹${max} or less` : "";
    const limits = `${veg ? "vegetarian " : ""}${wanted.length ? craving(wanted) : "food"}${cap}`;
    const spot = near.find((p) => p !== "food-street" && PLACE[p].kind !== "service");
    const far = spot ? ` Food Street is ${walk(spot, "food-street").minutes} minutes from ${PLACE[spot].name}.` : "";
    if (!found.length) return { text: `I can’t find ${limits} on the menus. Try raising the budget, or look through all ${STALLS.length} stalls.${far}`, tone: "food", link: { label: "See the menus", href: "#food" } };
    return {
      text: `${wanted.length ? (craving(wanted).startsWith("something") ? `Here’s ${limits}.` : `Here’s what I found for ${limits}.`) : `Here are some good places to start${cap}${veg ? ", all vegetarian" : nonveg ? ", none of it vegetarian" : ""}.`}${far}`,
      tone: "food",
      dishes: found,
      route: spot ? { from: spot, to: "food-street" } : undefined,
      memory: { strands: ["food"], day },
    };
  }

  /* Directions */
  const named = namedEvents(q);
  if ((directions || is(/\bwhere\b/)) && near.length) {
    const [a, b] = near;
    const from: PlaceId = b ? (is(/\bfrom\b/) && q.indexOf(" from ") > q.indexOf(" to ") && is(/ to /) ? b : a) : a === "gate" ? "main-stage" : "gate";
    const to = b ? (from === a ? b : a) : a;
    return { text: describeWalk(from, to) + (PLACE[to].kind === "service" ? "" : ` ${PLACE[to].note}`), tone: PLACE[to].strand ?? "art", route: { from, to } };
  }

  /* A particular event */
  if (named.length && named.length <= 3) {
    const hits = day ? named.filter((e) => e.day === day) : named;
    const e = hits[0] ?? named[0];
    const text =
      named.length === 1 || hits.length === 1
        ? `${e.title} is on ${dayName(e.day)}, ${span(e.start, e.end)}, at ${PLACE[e.place].name}. ${e.blurb}`
        : `You have ${(hits.length || named.length) === 2 ? "two" : "three"} chances, on ${list([...new Set((hits.length ? hits : named).map((x) => dayName(x.day)))])}.`;
    return { text, tone: e.strand, events: hits.length ? hits : named, route: is(/\bwhere\b/) ? { from: "gate", to: e.place } : undefined, memory: { strands: [e.strand], day: e.day } };
  }

  /* What's on */
  if (strands.length || day || slot || is(/\b(whats on|what is on|happening|events?|to do|can i do|should i do|watch|see|fun|recommend|suggest|bored|today|tonight|right now)\b/)) {
    const useDay = day ?? (is(/^ (and|what about|how about) /) ? memory.day : undefined);
    const hits = EVENTS.filter((e) => (!useDay || e.day === useDay) && (!strands.length || strands.includes(e.strand)) && (!slot || (e.start < slot.to && e.end > slot.from + 15)));
    const when = useDay && slot?.part ? ` on ${dayName(useDay)} ${slot.part}` : `${useDay ? ` on ${dayName(useDay)}` : ""}${slot ? ` ${slot.label}` : ""}`;
    const early = now.phase === "before" && is(/\b(today|tonight|now)\b/) ? `The festival starts in ${now.days} ${now.days === 1 ? "day" : "days"}. ` : "";
    if (!hits.length) {
      const wider = EVENTS.filter((e) => !strands.length || strands.includes(e.strand)).slice(0, 3);
      return { text: `Nothing${strands.length ? ` in ${strandNames(strands)}` : ""}${when}. Here’s the closest I have.`, tone: strands[0], events: wider, memory: { strands, day: useDay } };
    }
    const top = [...hits].sort((a, b) => Number(!!b.headline) - Number(!!a.headline) || Number(!!a.dropIn) - Number(!!b.dropIn) || a.day - b.day || a.start - b.start).slice(0, 4);
    top.sort((a, b) => a.day - b.day || a.start - b.start);
    const kind = strands.length ? ` ${strandNames(strands)}` : "";
    return {
      text: early + (hits.length > top.length ? `There are ${hits.length}${kind} events${when}. I’d start with these.` : `${hits.length === 1 ? `One${kind} event` : `${hits.length}${kind} events`}${when}.`),
      tone: strands[0] ?? (top.find((e) => e.headline) ?? top[0]).strand,
      events: top,
      memory: { strands, day: useDay },
      next: useDay ? [useDay < 3 ? `And on ${dayName((useDay + 1) as Day)}?` : "And on Thursday?"] : ["What’s on Friday evening?", "Make me a plan"],
    };
  }

  return {
    text: `I don’t have an answer for that. I know the timetable, the menus, the map, passes and how to get here. For anything else, the university helpline is ${HELPLINE.label}.`,
    next: ["What’s on Saturday?", "Where can I get biryani?", "How do I get here?"],
  };
}

export async function ask(question: string, items: PlanItem[], memory: Memory): Promise<Reply> {
  // A short beat, so the answer reads as a reply rather than a flicker.
  await new Promise((r) => setTimeout(r, 420 + Math.min(question.length * 6, 380)));
  return answer(question, items, memory);
}
