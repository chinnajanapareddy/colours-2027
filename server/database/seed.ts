import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_OFFICIAL_CATEGORIES, OFFICIAL_FESTIVAL_INFO } from "../src/data/officialFestivalData.js";
import { env } from "../src/config/env.js";
import { pool, query } from "../src/db/pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Default: festival reference data only, and existing rows are never touched.
// --sample adds made-up stalls, dishes and offers for local development.
const sample = process.argv.includes("--sample");
const raw = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/raw.json"), "utf8"));

async function upsert(table: string, rows: Array<Record<string, unknown>>, keyColumns: string[]): Promise<void> {
  for (const row of rows) {
    const columns = Object.keys(row);
    const assignments = columns
      .filter((column) => !keyColumns.includes(column))
      .map((column) => `"${column}" = EXCLUDED."${column}"`)
      .join(", ");
    const conflict = keyColumns.map((column) => `"${column}"`).join(", ");
    await query(
      `INSERT INTO "${table}" (${columns.map((column) => `"${column}"`).join(", ")})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(", ")})
       ON CONFLICT (${conflict}) ${sample && assignments ? `DO UPDATE SET ${assignments}` : "DO NOTHING"}`,
      columns.map((column) => row[column]),
    );
  }
}

async function seed(): Promise<void> {
  if (sample && env.NODE_ENV === "production") throw new Error("Sample data must not be loaded in production.");
  await query(
    `INSERT INTO festival_config
      (id, name, institution, event, dates, start_date, end_date, venue, expected_participation, data_verified)
     VALUES ('colours-2027', $1, $2, $3, $4, $5, $6, $7, $8, false)
     ON CONFLICT (id) DO ${sample
       ? `UPDATE SET name = EXCLUDED.name, institution = EXCLUDED.institution,
       event = EXCLUDED.event, dates = EXCLUDED.dates, start_date = EXCLUDED.start_date,
       end_date = EXCLUDED.end_date, venue = EXCLUDED.venue, expected_participation = EXCLUDED.expected_participation`
       : "NOTHING"}`,
    [
      raw.festival.name ?? OFFICIAL_FESTIVAL_INFO.name,
      raw.festival.institution ?? OFFICIAL_FESTIVAL_INFO.institution,
      raw.festival.event ?? OFFICIAL_FESTIVAL_INFO.event,
      raw.festival.dates ?? OFFICIAL_FESTIVAL_INFO.dates,
      raw.festival.startDate ?? OFFICIAL_FESTIVAL_INFO.startDate,
      raw.festival.endDate ?? OFFICIAL_FESTIVAL_INFO.endDate,
      raw.festival.venue ?? OFFICIAL_FESTIVAL_INFO.venue,
      OFFICIAL_FESTIVAL_INFO.expectedParticipation,
    ],
  );

  const categories = ALL_OFFICIAL_CATEGORIES.map((category, index) => ({
    id: category.id,
    name: category.name,
    short: category.short,
    image: category.image,
    blurb: category.blurb,
    sort_order: category.officialNumber ?? index,
    section: category.section,
    official_number: category.officialNumber ?? null,
    is_selectable: category.isSelectable,
    is_prohibited: category.isProhibited,
    is_official: true,
  }));
  await upsert("categories", categories, ["id"]);

  const stalls = raw.stalls.map((stall: Record<string, any>) => {
    const slot = raw.slots.find((item: Record<string, any>) => item.id === stall.slotId);
    return {
      id: stall.id,
      slot_id: stall.slotId,
      stall_number: slot?.number ?? null,
      name: stall.name,
      vendor: stall.vendor,
      tagline: stall.tagline ?? "",
      description: stall.description ?? "",
      category_ids: stall.categoryIds ?? [],
      image: stall.image ?? "/img/biryani.jpg",
      accent: stall.accent ?? "#F97316",
      featured: Boolean(stall.featured),
      popular: Boolean(stall.popular),
      main_category: "food",
      allocation_status: "confirmed",
      status: "active",
    };
  });
  if (sample) await upsert("stalls", stalls, ["id"]);

  await query(
    `INSERT INTO ground_map (id, width, height, boundary, entrance, open_area, nodes, edges, verified)
     VALUES ('main', $1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO ${sample
       ? `UPDATE SET width = EXCLUDED.width, height = EXCLUDED.height,
       boundary = EXCLUDED.boundary, entrance = EXCLUDED.entrance, open_area = EXCLUDED.open_area,
       nodes = EXCLUDED.nodes, edges = EXCLUDED.edges, verified = EXCLUDED.verified`
       : "NOTHING"}`,
    [
      raw.map.width, raw.map.height, JSON.stringify(raw.map.boundary), JSON.stringify(raw.map.entrance),
      JSON.stringify(raw.map.openArea), JSON.stringify(raw.map.nodes), JSON.stringify(raw.map.edges),
      Boolean(raw.map.verified),
    ],
  );

  const slots = raw.slots.map((slot: Record<string, any>) => ({
    id: slot.id,
    number: slot.number,
    x: slot.x,
    y: slot.y,
    width: slot.width,
    height: slot.height,
    side: slot.side,
    zone: "food_zone",
    coordinates_verified: false,
    availability: sample ? (slot.availability ?? "available") : "available",
    stall_id: sample ? (raw.stalls.find((stall: Record<string, any>) => stall.slotId === slot.id)?.id ?? null) : null,
  }));
  await upsert("map_slots", slots, ["id"]);

  await upsert("facilities", [
    {
      id: "main-entrance",
      name: raw.map.entrance.label ?? "Main Entrance",
      type: "entrance",
      description: "Primary visitor entrance to the festival ground.",
      x: raw.map.entrance.x,
      y: raw.map.entrance.y,
      status: "active",
    },
  ], ["id"]);

  if (sample) await upsert("menu_items", raw.menuItems.map((item: Record<string, any>) => ({
    id: item.id,
    stall_id: item.stallId,
    name: item.name,
    price: item.price,
    diet: item.diet,
    section: item.section,
    description: item.description ?? "",
    available: Boolean(item.available),
    popular: Boolean(item.popular),
  })), ["id"]);

  if (sample) await upsert("offers", raw.offers.map((offer: Record<string, any>) => ({
    id: offer.id,
    stall_id: offer.stallId,
    title: offer.title,
    type: offer.type,
    description: offer.description,
    original_price: offer.originalPrice,
    offer_price: offer.offerPrice,
    valid_from: offer.validFrom,
    valid_to: offer.validTo,
    image: offer.image ?? "/img/biryani.jpg",
    approval_status: "approved",
  })), ["id"]);

  console.log(sample ? "Reference and SAMPLE data seeded." : "Festival reference data seeded. No stalls, dishes, offers or accounts added.");
}

seed()
  .catch((error: unknown) => {
    console.error("PostgreSQL seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
