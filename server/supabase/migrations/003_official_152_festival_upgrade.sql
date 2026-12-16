-- ==============================================================================
-- Safe Additive Migration: COLOURS 2027 Official 152 Stall & Category Upgrade
-- Non-destructive: preserves ALL existing 18 stalls, 71 menu items, 7 offers,
-- manager assignments, user profiles, and Row Level Security policies.
-- ==============================================================================

-- 1. Extend festival_config with national festival & auction details
alter table public.festival_config
  add column if not exists expected_participation text default '50,000 young aspirants from various institutes',
  add column if not exists auction_info jsonb not null default '{}'::jsonb;

update public.festival_config
set
  name = 'COLOURS 2027',
  institution = 'Aditya University',
  event = 'A National Level Youth Festival',
  dates = '7, 8 and 9 January 2027',
  venue = 'Aditya University, Surampalem, Andhra Pradesh, India',
  expected_participation = '50,000 young aspirants from various institutes',
  auction_info = '{
    "dates": "16 and 17 December 2026",
    "venue": "Abdul Kalam Bhavan Seminar Hall",
    "depositInr": 10000,
    "cashCounterVenue": "Cotton Bhavan Cash Counter",
    "finalBalanceDeadline": "28 December 2026",
    "contacts": [
      {"name": "Mr. J. D. Venkatesh", "phone": "77310 27776"},
      {"name": "Mr. A. V. Madhava Rao", "phone": "95055 18255"}
    ]
  }'::jsonb
where id = 'colours-2027';

-- 2. Extend categories table for Food (45), Games (25), and Prohibited (4)
alter table public.categories
  add column if not exists section text not null default 'food',
  add column if not exists official_number int,
  add column if not exists is_selectable boolean not null default true,
  add column if not exists is_prohibited boolean not null default false,
  add column if not exists is_official boolean not null default true;

alter table public.categories
  drop constraint if exists categories_section_check;

alter table public.categories
  add constraint categories_section_check
  check (section in ('food', 'games', 'prohibited'));

-- Keep legacy 8 categories non-breaking (flagged is_official = false so official 45+25 lists stay exact)
update public.categories
set is_official = false
where id in ('biryani', 'momos', 'south-indian', 'chaat', 'fast-food', 'rolls', 'desserts', 'beverages');

-- Insert 45 official Food categories
insert into public.categories (id, name, short, image, blurb, sort_order, section, official_number, is_selectable, is_prohibited, is_official)
values
  ('food-01-biryani', 'Biryani', 'Biryani', '/img/biryani.jpg', 'Official Fete Food Auction Category #1: Biryani', 1, 'food', 1, true, false, true),
  ('food-02-cool-drinks', 'Cool Drinks', 'Cool Drinks', '/img/drinks.jpg', 'Official Fete Food Auction Category #2: Cool Drinks', 2, 'food', 2, true, false, true),
  ('food-03-fried-rice', 'Fried Rice', 'Fried Rice', '/img/momos.jpg', 'Official Fete Food Auction Category #3: Fried Rice', 3, 'food', 3, true, false, true),
  ('food-04-chaat-pani-puri', 'Chaat & Pani Puri', 'Chaat & Pani Puri', '/img/chaat.jpg', 'Official Fete Food Auction Category #4: Chaat & Pani Puri', 4, 'food', 4, true, false, true),
  ('food-05-ice-cream', 'Ice Cream', 'Ice Cream', '/img/desserts.jpg', 'Official Fete Food Auction Category #5: Ice Cream', 5, 'food', 5, true, false, true),
  ('food-06-manchurian', 'Manchurian', 'Manchurian', '/img/momos.jpg', 'Official Fete Food Auction Category #6: Manchurian', 6, 'food', 6, true, false, true),
  ('food-07-chocolate-fountain', 'Chocolate Fountain', 'Chocolate Fountain', '/img/desserts.jpg', 'Official Fete Food Auction Category #7: Chocolate Fountain', 7, 'food', 7, true, false, true),
  ('food-08-juice-point', 'Juice Point', 'Juice Point', '/img/drinks.jpg', 'Official Fete Food Auction Category #8: Juice Point', 8, 'food', 8, true, false, true),
  ('food-09-rolls-frankies', 'Rolls & Frankies', 'Rolls & Frankies', '/img/rolls.jpg', 'Official Fete Food Auction Category #9: Rolls & Frankies', 9, 'food', 9, true, false, true),
  ('food-10-haleem', 'Haleem', 'Haleem', '/img/biryani.jpg', 'Official Fete Food Auction Category #10: Haleem', 10, 'food', 10, true, false, true),
  ('food-11-fried-chicken', 'Fried Chicken', 'Fried Chicken', '/img/biryani.jpg', 'Official Fete Food Auction Category #11: Fried Chicken', 11, 'food', 11, true, false, true),
  ('food-12-tandoori', 'Tandoori', 'Tandoori', '/img/biryani.jpg', 'Official Fete Food Auction Category #12: Tandoori', 12, 'food', 12, true, false, true),
  ('food-13-bajji-samosa', 'Bajji & Samosa', 'Bajji & Samosa', '/img/chaat.jpg', 'Official Fete Food Auction Category #13: Bajji & Samosa', 13, 'food', 13, true, false, true),
  ('food-14-momos', 'Momos', 'Momos', '/img/momos.jpg', 'Official Fete Food Auction Category #14: Momos', 14, 'food', 14, true, false, true),
  ('food-15-milk-items', 'Milk Items', 'Milk Items', '/img/drinks.jpg', 'Official Fete Food Auction Category #15: Milk Items', 15, 'food', 15, true, false, true),
  ('food-16-bamboo-chicken', 'Bamboo Chicken', 'Bamboo Chicken', '/img/biryani.jpg', 'Official Fete Food Auction Category #16: Bamboo Chicken', 16, 'food', 16, true, false, true),
  ('food-17-seafood', 'Seafood', 'Seafood', '/img/biryani.jpg', 'Official Fete Food Auction Category #17: Seafood', 17, 'food', 17, true, false, true),
  ('food-18-desserts', 'Desserts', 'Desserts', '/img/desserts.jpg', 'Official Fete Food Auction Category #18: Desserts', 18, 'food', 18, true, false, true),
  ('food-19-fruits-coconut', 'Fruits & Coconut', 'Fruits & Coconut', '/img/drinks.jpg', 'Official Fete Food Auction Category #19: Fruits & Coconut', 19, 'food', 19, true, false, true),
  ('food-20-shawarma', 'Shawarma', 'Shawarma', '/img/rolls.jpg', 'Official Fete Food Auction Category #20: Shawarma', 20, 'food', 20, true, false, true),
  ('food-21-bakery-products', 'Bakery Products', 'Bakery Products', '/img/desserts.jpg', 'Official Fete Food Auction Category #21: Bakery Products', 21, 'food', 21, true, false, true),
  ('food-22-dosa', 'Dosa', 'Dosa', '/img/dosa.jpg', 'Official Fete Food Auction Category #22: Dosa', 22, 'food', 22, true, false, true),
  ('food-23-soups', 'Soups', 'Soups', '/img/momos.jpg', 'Official Fete Food Auction Category #23: Soups', 23, 'food', 23, true, false, true),
  ('food-24-tiffins', 'Tiffins', 'Tiffins', '/img/dosa.jpg', 'Official Fete Food Auction Category #24: Tiffins', 24, 'food', 24, true, false, true),
  ('food-25-bread-omelette-egg-kulfi', 'Bread Omelette & Egg Kulfi', 'Bread Omelette…', '/img/pizza.jpg', 'Official Fete Food Auction Category #25: Bread Omelette & Egg Kulfi', 25, 'food', 25, true, false, true),
  ('food-26-chapathi-pulka', 'Chapathi & Pulka', 'Chapathi & Pulka', '/img/dosa.jpg', 'Official Fete Food Auction Category #26: Chapathi & Pulka', 26, 'food', 26, true, false, true),
  ('food-27-french-fries-spring-potato', 'French Fries & Spring Potato', 'French Fries &…', '/img/chaat.jpg', 'Official Fete Food Auction Category #27: French Fries & Spring Potato', 27, 'food', 27, true, false, true),
  ('food-28-peechumittai', 'Peechumittai', 'Peechumittai', '/img/desserts.jpg', 'Official Fete Food Auction Category #28: Peechumittai', 28, 'food', 28, true, false, true),
  ('food-29-coffee-tea', 'Coffee & Tea', 'Coffee & Tea', '/img/drinks.jpg', 'Official Fete Food Auction Category #29: Coffee & Tea', 29, 'food', 29, true, false, true),
  ('food-30-noodles', 'Noodles', 'Noodles', '/img/momos.jpg', 'Official Fete Food Auction Category #30: Noodles', 30, 'food', 30, true, false, true),
  ('food-31-sugarcane-juice', 'Sugarcane Juice', 'Sugarcane Juice', '/img/drinks.jpg', 'Official Fete Food Auction Category #31: Sugarcane Juice', 31, 'food', 31, true, false, true),
  ('food-32-kerala-specials', 'Kerala Specials', 'Kerala Specials', '/img/biryani.jpg', 'Official Fete Food Auction Category #32: Kerala Specials', 32, 'food', 32, true, false, true),
  ('food-33-live-bobbatlu', 'Live Bobbatlu', 'Live Bobbatlu', '/img/desserts.jpg', 'Official Fete Food Auction Category #33: Live Bobbatlu', 33, 'food', 33, true, false, true),
  ('food-34-pizza', 'Pizza', 'Pizza', '/img/pizza.jpg', 'Official Fete Food Auction Category #34: Pizza', 34, 'food', 34, true, false, true),
  ('food-35-roti', 'Roti', 'Roti', '/img/dosa.jpg', 'Official Fete Food Auction Category #35: Roti', 35, 'food', 35, true, false, true),
  ('food-36-fire-paan', 'Fire Paan', 'Fire Paan', '/img/desserts.jpg', 'Official Fete Food Auction Category #36: Fire Paan', 36, 'food', 36, true, false, true),
  ('food-37-veg-starters', 'Veg Starters', 'Veg Starters', '/img/momos.jpg', 'Official Fete Food Auction Category #37: Veg Starters', 37, 'food', 37, true, false, true),
  ('food-38-pav-bhaji-vada-pav', 'Pav Bhaji & Vada Pav', 'Pav Bhaji & V…', '/img/chaat.jpg', 'Official Fete Food Auction Category #38: Pav Bhaji & Vada Pav', 38, 'food', 38, true, false, true),
  ('food-39-kulfi', 'Kulfi', 'Kulfi', '/img/desserts.jpg', 'Official Fete Food Auction Category #39: Kulfi', 39, 'food', 39, true, false, true),
  ('food-40-live-putharekulu', 'Live Putharekulu', 'Live Putharekulu', '/img/desserts.jpg', 'Official Fete Food Auction Category #40: Live Putharekulu', 40, 'food', 40, true, false, true),
  ('food-41-jalebi', 'Jalebi', 'Jalebi', '/img/desserts.jpg', 'Official Fete Food Auction Category #41: Jalebi', 41, 'food', 41, true, false, true),
  ('food-42-ice-crush', 'Ice Crush', 'Ice Crush', '/img/desserts.jpg', 'Official Fete Food Auction Category #42: Ice Crush', 42, 'food', 42, true, false, true),
  ('food-43-ragi-sangati-natu-kodi-pulusu', 'Ragi Sangati & Natu Kodi Pulusu', 'Ragi Sangati &…', '/img/biryani.jpg', 'Official Fete Food Auction Category #43: Ragi Sangati & Natu Kodi Pulusu', 43, 'food', 43, true, false, true),
  ('food-44-waffles', 'Waffles', 'Waffles', '/img/desserts.jpg', 'Official Fete Food Auction Category #44: Waffles', 44, 'food', 44, true, false, true),
  ('food-45-korean-cuisine', 'Korean Cuisine', 'Korean Cuisine', '/img/momos.jpg', 'Official Fete Food Auction Category #45: Korean Cuisine', 45, 'food', 45, true, false, true)
on conflict (id) do update set
  name = excluded.name,
  short = excluded.short,
  section = excluded.section,
  official_number = excluded.official_number,
  is_selectable = excluded.is_selectable,
  is_prohibited = excluded.is_prohibited,
  is_official = excluded.is_official,
  sort_order = excluded.sort_order;

-- Insert 25 official Game categories
insert into public.categories (id, name, short, image, blurb, sort_order, section, official_number, is_selectable, is_prohibited, is_official)
values
  ('game-01-jukebox', 'Jukebox', 'Jukebox', '/img/drinks.jpg', 'Official Fete Game Auction Category #1: Jukebox', 101, 'games', 1, true, false, true),
  ('game-02-tattoo', 'Tattoo', 'Tattoo', '/img/drinks.jpg', 'Official Fete Game Auction Category #2: Tattoo', 102, 'games', 2, true, false, true),
  ('game-03-scary-house', 'Scary House', 'Scary House', '/img/drinks.jpg', 'Official Fete Game Auction Category #3: Scary House', 103, 'games', 3, true, false, true),
  ('game-04-photo-shoot', 'Photo Shoot', 'Photo Shoot', '/img/drinks.jpg', 'Official Fete Game Auction Category #4: Photo Shoot', 104, 'games', 4, true, false, true),
  ('game-05-glass-ball', 'Glass Ball', 'Glass Ball', '/img/drinks.jpg', 'Official Fete Game Auction Category #5: Glass Ball', 105, 'games', 5, true, false, true),
  ('game-06-ar-vr', 'AR & VR', 'AR & VR', '/img/drinks.jpg', 'Official Fete Game Auction Category #6: AR & VR', 106, 'games', 6, true, false, true),
  ('game-07-gun-shooting', 'Gun Shooting', 'Gun Shooting', '/img/drinks.jpg', 'Official Fete Game Auction Category #7: Gun Shooting', 107, 'games', 7, true, false, true),
  ('game-08-lucky-six', 'Lucky Six', 'Lucky Six', '/img/drinks.jpg', 'Official Fete Game Auction Category #8: Lucky Six', 108, 'games', 8, true, false, true),
  ('game-09-flower-nursery', 'Flower Nursery', 'Flower Nursery', '/img/drinks.jpg', 'Official Fete Game Auction Category #9: Flower Nursery', 109, 'games', 9, true, false, true),
  ('game-10-hair-style-nail-art', 'Hair Style & Nail Art', 'Hair Style & N…', '/img/drinks.jpg', 'Official Fete Game Auction Category #10: Hair Style & Nail Art', 110, 'games', 10, true, false, true),
  ('game-11-darts', 'Darts', 'Darts', '/img/drinks.jpg', 'Official Fete Game Auction Category #11: Darts', 111, 'games', 11, true, false, true),
  ('game-12-fish-spa', 'Fish Spa', 'Fish Spa', '/img/drinks.jpg', 'Official Fete Game Auction Category #12: Fish Spa', 112, 'games', 12, true, false, true),
  ('game-13-ring-game', 'Ring Game', 'Ring Game', '/img/drinks.jpg', 'Official Fete Game Auction Category #13: Ring Game', 113, 'games', 13, true, false, true),
  ('game-14-bottle-up', 'Bottle Up', 'Bottle Up', '/img/drinks.jpg', 'Official Fete Game Auction Category #14: Bottle Up', 114, 'games', 14, true, false, true),
  ('game-15-horn-balloon', 'Horn & Balloon', 'Horn & Balloon', '/img/drinks.jpg', 'Official Fete Game Auction Category #15: Horn & Balloon', 115, 'games', 15, true, false, true),
  ('game-16-melody-hub', 'Melody Hub', 'Melody Hub', '/img/drinks.jpg', 'Official Fete Game Auction Category #16: Melody Hub', 116, 'games', 16, true, false, true),
  ('game-17-mystery-box-game', 'Mystery Box Game', 'Mystery Box Ga…', '/img/drinks.jpg', 'Official Fete Game Auction Category #17: Mystery Box Game', 117, 'games', 17, true, false, true),
  ('game-18-ping-pong', 'Ping Pong', 'Ping Pong', '/img/drinks.jpg', 'Official Fete Game Auction Category #18: Ping Pong', 118, 'games', 18, true, false, true),
  ('game-19-wood-art', 'Wood Art', 'Wood Art', '/img/drinks.jpg', 'Official Fete Game Auction Category #19: Wood Art', 119, 'games', 19, true, false, true),
  ('game-20-buzz-wire', 'Buzz Wire', 'Buzz Wire', '/img/drinks.jpg', 'Official Fete Game Auction Category #20: Buzz Wire', 120, 'games', 20, true, false, true),
  ('game-21-bouncing-ball', 'Bouncing Ball', 'Bouncing Ball', '/img/drinks.jpg', 'Official Fete Game Auction Category #21: Bouncing Ball', 121, 'games', 21, true, false, true),
  ('game-22-catch-the-stick', 'Catch the Stick', 'Catch the Stick', '/img/drinks.jpg', 'Official Fete Game Auction Category #22: Catch the Stick', 122, 'games', 22, true, false, true),
  ('game-23-archery', 'Archery', 'Archery', '/img/drinks.jpg', 'Official Fete Game Auction Category #23: Archery', 123, 'games', 23, true, false, true),
  ('game-24-graphology', 'Graphology', 'Graphology', '/img/drinks.jpg', 'Official Fete Game Auction Category #24: Graphology', 124, 'games', 24, true, false, true),
  ('game-25-slow-biking', 'Slow Biking', 'Slow Biking', '/img/drinks.jpg', 'Official Fete Game Auction Category #25: Slow Biking', 125, 'games', 25, true, false, true)
on conflict (id) do update set
  name = excluded.name,
  short = excluded.short,
  section = excluded.section,
  official_number = excluded.official_number,
  is_selectable = excluded.is_selectable,
  is_prohibited = excluded.is_prohibited,
  is_official = excluded.is_official,
  sort_order = excluded.sort_order;

-- Insert 4 Prohibited Games (strictly non-selectable)
insert into public.categories (id, name, short, image, blurb, sort_order, section, official_number, is_selectable, is_prohibited, is_official)
values
  ('prohibited-dice', 'Dice', 'Dice', '/img/chaat.jpg', 'Prohibited game: Dice is banned from COLOURS 2027 game stalls.', 901, 'prohibited', 1, false, true, true),
  ('prohibited-cards', 'Cards', 'Cards', '/img/chaat.jpg', 'Prohibited game: Cards is banned from COLOURS 2027 game stalls.', 902, 'prohibited', 2, false, true, true),
  ('prohibited-lucky-7', 'Lucky 7', 'Lucky 7', '/img/chaat.jpg', 'Prohibited game: Lucky 7 is banned from COLOURS 2027 game stalls.', 903, 'prohibited', 3, false, true, true),
  ('prohibited-colour-ball', 'Colour Ball', 'Colour Ball', '/img/chaat.jpg', 'Prohibited game: Colour Ball is banned from COLOURS 2027 game stalls.', 904, 'prohibited', 4, false, true, true)
on conflict (id) do update set
  name = excluded.name,
  section = 'prohibited',
  is_selectable = false,
  is_prohibited = true,
  is_official = true;

-- 3. Extend stalls & map_slots to support 152 unique stalls + food/game metadata
alter table public.stalls
  add column if not exists stall_number text,
  add column if not exists main_category text not null default 'unassigned',
  add column if not exists subcategory_id text references public.categories(id) on delete set null,
  add column if not exists allocation_status text not null default 'pending_allocation',
  add column if not exists game_name text,
  add column if not exists game_rules text,
  add column if not exists game_duration text,
  add column if not exists game_price numeric(10,2),
  add column if not exists coordinates_verified boolean not null default false;

alter table public.stalls
  drop constraint if exists stalls_main_category_check;
alter table public.stalls
  add constraint stalls_main_category_check
  check (main_category in ('food', 'games', 'unassigned'));

alter table public.stalls
  drop constraint if exists stalls_allocation_status_check;
alter table public.stalls
  add constraint stalls_allocation_status_check
  check (allocation_status in ('confirmed', 'pending_allocation', 'suspended'));

alter table public.map_slots
  add column if not exists coordinates_verified boolean not null default false,
  add column if not exists zone text not null default 'food_zone';

alter table public.map_slots
  drop constraint if exists map_slots_side_check;
alter table public.map_slots
  add constraint map_slots_side_check
  check (side in ('top', 'right', 'bottom', 'left', 'pending'));

-- Backfill existing 18 confirmed food stalls without overwriting their verified data
update public.stalls s
set
  stall_number = coalesce(s.stall_number, lpad(regexp_replace(ms.number, '\D', '', 'g'), 3, '0')),
  main_category = 'food',
  allocation_status = 'confirmed',
  coordinates_verified = true
from public.map_slots ms
where ms.id = s.slot_id
  and s.status = 'active';

update public.map_slots
set coordinates_verified = true
where id ~ '^(T|R|B|L)[0-9]{2}$';

update public.map_slots ms
set stall_id = s.id, availability = 'occupied'
from public.stalls s
where s.slot_id = ms.id
  and ms.stall_id is null;

-- Create guard preventing prohibited games from ever being assigned to a stall
create or replace function public.prevent_prohibited_game_assignment()
returns trigger
language plpgsql
as $prevent_prohibited_game$
begin
  if new.subcategory_id is not null and exists (
    select 1 from public.categories c where c.id = new.subcategory_id and (c.is_prohibited = true or c.is_selectable = false)
  ) then
    raise exception 'Prohibited game categories (Dice, Cards, Lucky 7, Colour Ball) cannot be assigned.'
      using errcode = 'check_violation';
  end if;
  if new.category_ids is not null and exists (
    select 1 from public.categories c where c.id = any(new.category_ids) and (c.is_prohibited = true or c.is_selectable = false)
  ) then
    raise exception 'Prohibited game categories cannot be attached to category_ids.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$prevent_prohibited_game$;

drop trigger if exists trg_prevent_prohibited_game on public.stalls;
create trigger trg_prevent_prohibited_game
  before insert or update on public.stalls
  for each row execute function public.prevent_prohibited_game_assignment();

-- Generate missing map_slots (P039..P152) and pending stall records for slots 001..152
do $seed_152$
declare
  n int;
  pad3 text;
  existing_slot record;
begin
  for n in 1..152 loop
    pad3 := lpad(n::text, 3, '0');

    -- Ensure map_slot exists for 039..152 (001..038 already exist with verified geometry)
    if n > 38 then
      insert into public.map_slots (id, number, x, y, width, height, side, availability, stall_id, coordinates_verified, zone)
      values (
        'P' || pad3,
        pad3,
        0,
        0,
        54,
        46,
        'pending',
        'available',
        null,
        false,
        case when n <= 110 then 'food_zone' else 'game_zone' end
      )
      on conflict (id) do nothing;
    end if;

    select * into existing_slot
    from public.map_slots
    where lpad(regexp_replace(number, '\D', '', 'g'), 3, '0') = pad3
    limit 1;

    if existing_slot.stall_id is null then
      insert into public.stalls (
        id,
        slot_id,
        stall_number,
        name,
        vendor,
        tagline,
        description,
        main_category,
        allocation_status,
        category_ids,
        status,
        coordinates_verified
      )
      values (
        'pending-stall-' || pad3,
        existing_slot.id,
        pad3,
        'Pending Allocation — Stall #' || pad3,
        'Pending Auction Allocation',
        'Awaiting official auction allocation',
        'This stall slot is reserved for COLOURS 2027 and awaiting official auction allocation confirmation.',
        'unassigned',
        'pending_allocation',
        '{}',
        'pending',
        existing_slot.coordinates_verified
      )
      on conflict (id) do nothing;

      update public.map_slots
      set stall_id = 'pending-stall-' || pad3
      where id = existing_slot.id and stall_id is null;
    end if;
  end loop;
end;
$seed_152$;

create unique index if not exists uq_stalls_stall_number
  on public.stalls(stall_number)
  where stall_number is not null;

-- 4. Update menu_items for Egg diet, category link, and featured indicator
alter table public.menu_items
  drop constraint if exists menu_items_diet_check;
alter table public.menu_items
  add constraint menu_items_diet_check
  check (diet in ('veg', 'nonveg', 'egg'));

alter table public.menu_items
  add column if not exists category_id text references public.categories(id) on delete set null,
  add column if not exists featured boolean not null default false;

-- Update public stalls read policy so pending slots can be displayed cleanly on public 152-stall map
drop policy if exists "stalls_public_read" on public.stalls;
create policy "stalls_public_read" on public.stalls
  for select using (status in ('active', 'pending') or public.is_stall_manager(id) or public.is_admin());

-- 5. Extend events for Sports, Culturals & Creo (no invented timings/fees)
alter table public.events
  add column if not exists section text not null default 'general',
  add column if not exists sub_group text not null default '',
  add column if not exists participation_type text not null default '',
  add column if not exists eligibility text not null default '',
  add column if not exists fee_info text not null default 'Pending confirmation',
  add column if not exists timing_confirmed boolean not null default false;

alter table public.events
  drop constraint if exists events_section_check;
alter table public.events
  add constraint events_section_check
  check (section in ('general', 'sports', 'culturals', 'creo'));

-- 6. Festival announcements table
create table if not exists public.festival_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category text not null default 'general',
  pinned boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_announcements_updated_at on public.festival_announcements;
create trigger trg_announcements_updated_at
  before update on public.festival_announcements
  for each row execute function public.set_updated_at();

alter table public.festival_announcements enable row level security;

drop policy if exists "announcements_public_read" on public.festival_announcements;
create policy "announcements_public_read" on public.festival_announcements
  for select using (active = true or public.is_admin());

drop policy if exists "announcements_admin_write" on public.festival_announcements;
create policy "announcements_admin_write" on public.festival_announcements
  for all using (public.is_admin());

grant select on public.festival_announcements to anon, authenticated;
grant all on public.festival_announcements to service_role;

-- 7. Import Official Sports (23), Culturals (5), and Creo (9) Events idempotently
alter table public.events
  add column if not exists slug text;

create unique index if not exists uq_events_slug
  on public.events(slug)
  where slug is not null;

insert into public.events (slug, title, description, category, section, sub_group, participation_type, venue, day_iso, start_time, end_time, featured, status, eligibility, fee_info, timing_confirmed)
values
  -- Sports: Team & Individual (10)
  ('sport-01-football-men', 'Football (Men)', 'Official COLOURS 2027 men''s inter-collegiate football tournament at Aditya University.', 'sports', 'sports', 'Team & Individual Sports', 'Team (Men)', 'University Sports Complex (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', true, 'scheduled', 'Registered college athletes; rulebook details pending.', 'Pending confirmation', false),
  ('sport-02-volleyball-men', 'Volleyball (Men)', 'Official COLOURS 2027 men''s volleyball championship.', 'sports', 'sports', 'Team & Individual Sports', 'Team (Men)', 'University Sports Complex (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', false, 'scheduled', 'Registered college athletes.', 'Pending confirmation', false),
  ('sport-03-basketball', 'Basketball (Men & Women)', 'Men''s and Women''s basketball competition at COLOURS 2027.', 'sports', 'sports', 'Team & Individual Sports', 'Team (Men & Women)', 'University Basketball Court (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', true, 'scheduled', 'Separate Men & Women divisions.', 'Pending confirmation', false),
  ('sport-04-kabaddi', 'Kabaddi (Men & Women)', 'Inter-university Kabaddi championship for Men and Women.', 'sports', 'sports', 'Team & Individual Sports', 'Team (Men & Women)', 'Sports Grounds (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', false, 'scheduled', 'Men & Women categories.', 'Pending confirmation', false),
  ('sport-05-kho-kho', 'Kho-Kho (Men & Women)', 'Official Kho-Kho tournament for Men & Women.', 'sports', 'sports', 'Team & Individual Sports', 'Team (Men & Women)', 'Sports Grounds (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Men & Women categories.', 'Pending confirmation', false),
  ('sport-06-throwball-women', 'Throwball (Women)', 'Women''s Throwball tournament at COLOURS 2027.', 'sports', 'sports', 'Team & Individual Sports', 'Team (Women)', 'Sports Grounds (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Women teams.', 'Pending confirmation', false),
  ('sport-07-table-tennis-singles', 'Table Tennis Singles (Men & Women)', 'Indoor Table Tennis Singles tournament for Men and Women.', 'sports', 'sports', 'Team & Individual Sports', 'Singles (Men & Women)', 'Indoor Arena (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Singles (Men & Women).', 'Pending confirmation', false),
  ('sport-08-chess', 'Chess (Men & Women)', 'Strategic Chess tournament for Men & Women at COLOURS 2027.', 'sports', 'sports', 'Team & Individual Sports', 'Individual (Men & Women)', 'Indoor Hall (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Men & Women categories.', 'Pending confirmation', false),
  ('sport-09-tennikoit-singles-women', 'Tennikoit Singles (Women)', 'Women''s Tennikoit Singles event.', 'sports', 'sports', 'Team & Individual Sports', 'Singles (Women)', 'Sports Grounds (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Women Singles.', 'Pending confirmation', false),
  ('sport-10-badminton-singles', 'Badminton Singles (Men & Women)', 'Badminton Singles championship for Men and Women.', 'sports', 'sports', 'Team & Individual Sports', 'Singles (Men & Women)', 'Indoor Badminton Courts (Pending Confirmation)', '2027-01-09', 'Pending', 'Pending', false, 'scheduled', 'Men & Women Singles.', 'Pending confirmation', false),
  -- Sports: Running (6)
  ('sport-11-100m', '100m', 'Official COLOURS 2027 100m track event.', 'sports', 'sports', 'Running Events', 'Track Event', 'Athletics Track (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-12-200m', '200m', 'Official COLOURS 2027 200m track event.', 'sports', 'sports', 'Running Events', 'Track Event', 'Athletics Track (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-13-400m', '400m', 'Official COLOURS 2027 400m track event.', 'sports', 'sports', 'Running Events', 'Track Event', 'Athletics Track (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-14-800m', '800m', 'Official COLOURS 2027 800m track event.', 'sports', 'sports', 'Running Events', 'Track Event', 'Athletics Track (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-15-1500m', '1500m', 'Official COLOURS 2027 1500m track event.', 'sports', 'sports', 'Running Events', 'Track Event', 'Athletics Track (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-16-5km-cross-country', '5 Km Cross Country (Men & Women)', 'Official COLOURS 2027 5 Km Cross Country (Men & Women).', 'sports', 'sports', 'Running Events', 'Men & Women', 'Campus Route (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', true, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  -- Sports: Relay (2)
  ('sport-17-4x100m-relay', '4 × 100m Relay (Men & Women)', '4 × 100m track relay competition for Men and Women.', 'sports', 'sports', 'Relay Events', 'Relay Team (Men & Women)', 'Athletics Track (Pending Confirmation)', '2027-01-09', 'Pending', 'Pending', false, 'scheduled', '4-member relay teams.', 'Pending confirmation', false),
  ('sport-18-4x400m-relay', '4 × 400m Relay (Men & Women)', '4 × 400m track relay competition for Men and Women.', 'sports', 'sports', 'Relay Events', 'Relay Team (Men & Women)', 'Athletics Track (Pending Confirmation)', '2027-01-09', 'Pending', 'Pending', false, 'scheduled', '4-member relay teams.', 'Pending confirmation', false),
  -- Sports: Jumping (3)
  ('sport-19-long-jump', 'Long Jump', 'Official COLOURS 2027 Long Jump event.', 'sports', 'sports', 'Jumping Events', 'Individual', 'Athletics Field (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-20-high-jump', 'High Jump', 'Official COLOURS 2027 High Jump event.', 'sports', 'sports', 'Jumping Events', 'Individual', 'Athletics Field (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-21-triple-jump', 'Triple Jump', 'Official COLOURS 2027 Triple Jump event.', 'sports', 'sports', 'Jumping Events', 'Individual', 'Athletics Field (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  -- Sports: Throwing (2)
  ('sport-22-discus-throw', 'Discus Throw', 'Official COLOURS 2027 Discus Throw event.', 'sports', 'sports', 'Throwing Events', 'Individual', 'Athletics Field (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  ('sport-23-shotput', 'Shotput', 'Official COLOURS 2027 Shotput event.', 'sports', 'sports', 'Throwing Events', 'Individual', 'Athletics Field (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official athletics eligibility pending confirmation.', 'Pending confirmation', false),
  -- Culturals (5)
  ('cultural-01-singing', 'Singing (Solo & Group)', 'Vocal music performances across Solo and Group categories at COLOURS 2027.', 'culturals', 'culturals', 'Vocal Music', 'Solo & Group', 'Main Stage / Auditorium (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', true, 'scheduled', 'Official eligibility details pending rulebook release.', 'Pending confirmation', false),
  ('cultural-02-instrumental', 'Instrumental (Solo & Group)', 'Live instrumental music competitions in Solo & Group formats.', 'culturals', 'culturals', 'Instrumental Music', 'Solo & Group', 'Main Stage / Auditorium (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official eligibility details pending rulebook release.', 'Pending confirmation', false),
  ('cultural-03-skit-drama', 'Skit / Drama (Group)', 'Group theatre, skit, and stage drama performances.', 'culturals', 'culturals', 'Theatre & Stage', 'Group', 'Auditorium / Open Stage (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Official eligibility details pending rulebook release.', 'Pending confirmation', false),
  ('cultural-04-dance-classical', 'Dance – Classical (Solo & Group)', 'Traditional & classical Indian dance performances in Solo and Group divisions.', 'culturals', 'culturals', 'Classical Dance', 'Solo & Group', 'Main Stage (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', true, 'scheduled', 'Official eligibility details pending rulebook release.', 'Pending confirmation', false),
  ('cultural-05-dance-western-hiphop', 'Dance – Western / Hip-Hop', 'Western and Hip-Hop dance performances at COLOURS 2027.', 'culturals', 'culturals', 'Western & Street Dance', 'Solo / Group (Pending Rulebook)', 'Main Stage (Pending Confirmation)', '2027-01-09', 'Pending', 'Pending', true, 'scheduled', 'Official eligibility details pending rulebook release.', 'Pending confirmation', false),
  -- Creo (9)
  ('creo-01-spot-photography', 'Spot Photography (Group)', 'On-campus spot photography challenge capturing the energy of COLOURS 2027.', 'creo', 'creo', 'Creative & Fine Arts', 'Group', 'Campus Grounds (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', false, 'scheduled', 'Group competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-02-sahityam', 'Sahityam (Solo)', 'Literary & creative writing competition celebrating language and expression.', 'creo', 'creo', 'Literary Arts', 'Solo', 'Academic Block (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', false, 'scheduled', 'Solo competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-03-mehendi', 'Mehendi (Solo)', 'Intricate traditional and contemporary mehendi art contest.', 'creo', 'creo', 'Creative Design', 'Solo', 'Creo Zone (Pending Confirmation)', '2027-01-07', 'Pending', 'Pending', false, 'scheduled', 'Solo competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-04-spot-painting', 'Spot Painting (Solo)', 'On-the-spot painting competition based on festival themes.', 'creo', 'creo', 'Fine Arts', 'Solo', 'Creo Zone (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', false, 'scheduled', 'Solo competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-05-movie-making', 'Movie Making (Group)', 'Short filmmaking and visual storytelling competition for student crews.', 'creo', 'creo', 'Visual Storytelling', 'Group', 'Screening Hall (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', true, 'scheduled', 'Group competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-06-fashion-show', 'Fashion Show (Solo)', 'Solo runway and costume design showcase at COLOURS 2027.', 'creo', 'creo', 'Style & Runway', 'Solo', 'Main Stage (Pending Confirmation)', '2027-01-08', 'Pending', 'Pending', true, 'scheduled', 'Solo competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-07-rangoli', 'Rangoli (Group)', 'Team rangoli design showcase celebrating colour and craft.', 'creo', 'creo', 'Traditional Arts', 'Group', 'Campus Courtyard (Pending Confirmation)', '2027-01-09', 'Pending', 'Pending', false, 'scheduled', 'Group competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-08-dumb-charades', 'Dumb Charades (Group)', 'Fast-paced team miming & guessing competition.', 'creo', 'creo', 'Stage & Quiz', 'Group', 'Seminar Hall (Pending Confirmation)', '2027-01-09', 'Pending', 'Pending', false, 'scheduled', 'Group competition; timings & fee pending official confirmation.', 'Pending confirmation', false),
  ('creo-09-treasure-hunt', 'Treasure Hunt (Group)', 'Campus-wide team clue solving & treasure hunt adventure.', 'creo', 'creo', 'Campus Quest', 'Group', 'Aditya University Campus (Pending Confirmation)', '2027-01-09', 'Pending', 'Pending', true, 'scheduled', 'Group competition; timings & fee pending official confirmation.', 'Pending confirmation', false)
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  section = excluded.section,
  sub_group = excluded.sub_group,
  participation_type = excluded.participation_type,
  eligibility = excluded.eligibility,
  fee_info = excluded.fee_info;

insert into public.festival_announcements (title, body, category, pinned, active)
select
  'COLOURS 2027 Fete Food & Game Stall Auctions',
  'Stall auctions take place on 16 and 17 December 2026 at Abdul Kalam Bhavan Seminar Hall (₹10,000 participation deposit per auction; 80% bid within 2 days, 20% by 28 Dec 2026 at Cotton Bhavan Cash Counter). Contacts: Mr. J. D. Venkatesh (77310 27776) & Mr. A. V. Madhava Rao (95055 18255).',
  'auction',
  true,
  true
where not exists (
  select 1 from public.festival_announcements where category = 'auction'
);
