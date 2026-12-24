-- Replace the Premium classroom TV advertisement benefit with contest participation eligibility.
-- Idempotent: safe to run more than once and preserves historical application/payment snapshots.

UPDATE subscription_plans AS sp
SET
  features = (
    COALESCE((
      SELECT jsonb_agg(item.value ORDER BY item.ordinality)
      FROM jsonb_array_elements(sp.features) WITH ORDINALITY AS item(value, ordinality)
      WHERE lower(item.value #>> '{}') NOT LIKE '%classroom%'
        AND lower(item.value #>> '{}') NOT LIKE '%contest participation eligibility%'
    ), '[]'::jsonb)
    || CASE
         WHEN sp.id = 'premium'
           THEN jsonb_build_array('Official COLOURS ''27 contest participation eligibility')
         ELSE '[]'::jsonb
       END
  ),
  unavailable_features = (
    COALESCE((
      SELECT jsonb_agg(item.value ORDER BY item.ordinality)
      FROM jsonb_array_elements(sp.unavailable_features) WITH ORDINALITY AS item(value, ordinality)
      WHERE lower(item.value #>> '{}') NOT LIKE '%classroom%'
        AND lower(item.value #>> '{}') NOT LIKE '%contest participation eligibility%'
    ), '[]'::jsonb)
    || CASE
         WHEN sp.id <> 'premium'
           THEN jsonb_build_array('Official COLOURS ''27 contest participation eligibility')
         ELSE '[]'::jsonb
       END
  ),
  entitlements = (sp.entitlements - 'classroom_tv')
    || jsonb_build_object('contest_participation_eligibility', sp.id = 'premium'),
  updated_at = now()
WHERE sp.id IN ('starter', 'growth', 'premium');
