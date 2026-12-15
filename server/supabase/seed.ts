import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server/.env");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const rawPath = path.resolve(__dirname, "../../src/data/raw.json");
const raw = JSON.parse(fs.readFileSync(rawPath, "utf-8"));

async function seed() {
  console.log("Seeding COLOURS 2027 data into Supabase...");

  // 1. Festival config
  const { error: festErr } = await supabase.from("festival_config").upsert({
    id: "colours-2027",
    name: raw.festival.name,
    institution: raw.festival.institution,
    event: raw.festival.event,
    dates: raw.festival.dates,
    start_date: raw.festival.startDate,
    end_date: raw.festival.endDate,
    venue: raw.festival.venue,
    data_verified: false,
  });
  if (festErr) throw festErr;

  // 2. Categories
  const categories = raw.categories.map((c: any, idx: number) => ({
    id: c.id,
    name: c.name,
    short: c.short,
    image: c.image,
    blurb: c.blurb,
    sort_order: idx,
  }));
  const { error: catErr } = await supabase.from("categories").upsert(categories);
  if (catErr) throw catErr;

  // 3. Ground map
  const { error: mapErr } = await supabase.from("ground_map").upsert({
    id: "main",
    width: raw.map.width,
    height: raw.map.height,
    boundary: raw.map.boundary,
    entrance: raw.map.entrance,
    open_area: raw.map.openArea,
    nodes: raw.map.nodes,
    edges: raw.map.edges,
    verified: raw.map.verified ?? false,
  });
  if (mapErr) throw mapErr;

  // 4. Stalls
  const stalls = raw.stalls.map((s: any) => ({
    id: s.id,
    slot_id: s.slotId,
    name: s.name,
    vendor: s.vendor,
    tagline: s.tagline,
    description: s.description,
    category_ids: s.categoryIds,
    image: s.image,
    accent: s.accent,
    featured: Boolean(s.featured),
    popular: Boolean(s.popular),
    verified: false,
    status: "active",
  }));
  const { error: stallErr } = await supabase.from("stalls").upsert(stalls);
  if (stallErr) throw stallErr;

  // 5. Map slots
  const slots = raw.slots.map((sl: any) => ({
    id: sl.id,
    number: sl.number,
    x: sl.x,
    y: sl.y,
    width: sl.width,
    height: sl.height,
    side: sl.side,
    availability: sl.availability,
    stall_id: sl.stallId ?? null,
  }));
  const { error: slotErr } = await supabase.from("map_slots").upsert(slots);
  if (slotErr) throw slotErr;

  // 5b. Facilities (derived from ground map layout)
  const { error: facErr } = await supabase.from("facilities").upsert([
    {
      id: "main-entrance",
      name: raw.map.entrance.label ?? "Main Entrance",
      type: "entrance",
      description: "Primary visitor entry gate on the west side of the festival ground.",
      x: raw.map.entrance.x,
      y: raw.map.entrance.y,
      status: "active",
    },
    {
      id: "central-seating",
      name: "Central Open Seating & Dining Lawn",
      type: "seating",
      description: "Open central courtyard surrounded by the north, east, south and west stall rows.",
      x: Math.round(raw.map.openArea.x + raw.map.openArea.width / 2),
      y: Math.round(raw.map.openArea.y + raw.map.openArea.height / 2),
      status: "active",
    },
  ]);
  if (facErr) throw facErr;

  // 6. Menu items
  const menuItems = raw.menuItems.map((m: any) => ({
    id: m.id,
    stall_id: m.stallId,
    name: m.name,
    price: m.price,
    diet: m.diet,
    section: m.section,
    description: m.description,
    available: Boolean(m.available),
    popular: Boolean(m.popular),
  }));
  const { error: menuErr } = await supabase.from("menu_items").upsert(menuItems);
  if (menuErr) throw menuErr;

  // 7. Offers
  const offers = raw.offers.map((o: any) => ({
    id: o.id,
    stall_id: o.stallId,
    title: o.title,
    type: o.type,
    description: o.description,
    original_price: o.originalPrice,
    offer_price: o.offerPrice,
    valid_from: o.validFrom,
    valid_to: o.validTo,
    image: o.image,
    approval_status: "approved",
  }));
  const { error: offerErr } = await supabase.from("offers").upsert(offers);
  if (offerErr) throw offerErr;

  // 8. Sample festival events schedule
  const { count: existingEvents } = await supabase.from("events").select("*", { count: "exact", head: true });
  if (!existingEvents) {
    const { error: evErr } = await supabase.from("events").insert([
      {
        title: "Opening Ceremony & Food Carnival Kickoff",
        description: "Inauguration of COLOURS 2027 Food & Fun Festival at the Main Stage.",
        category: "ceremony",
        venue: "Main Stage",
        day_iso: "2027-01-07",
        start_time: "10:00",
        end_time: "11:30",
        featured: true,
        status: "scheduled",
      },
      {
        title: "Battle of Bands",
        description: "Inter-university live music showcase alongside the evening food crawl.",
        category: "music",
        venue: "Open Air Arena",
        day_iso: "2027-01-08",
        start_time: "18:00",
        end_time: "21:00",
        featured: true,
        status: "scheduled",
      },
      {
        title: "Grand Finale & DJ Night",
        description: "Closing celebrations, awards, and late-night street food specials.",
        category: "finale",
        venue: "Main Stage",
        day_iso: "2027-01-09",
        start_time: "19:30",
        end_time: "22:30",
        featured: true,
        status: "scheduled",
      },
    ]);
    if (evErr) throw evErr;
  }

  console.log("Seed completed successfully!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
