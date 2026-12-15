-- ==============================================================================
-- Safe Additive Migration: Menu Item Images
-- Non-destructive: adds nullable image column to public.menu_items.
-- ==============================================================================

alter table public.menu_items
  add column if not exists image text;
