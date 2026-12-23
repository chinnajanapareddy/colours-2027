-- Safe idempotent migration for unique Indian mobile number authentication
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM app_users
    WHERE phone IS NOT NULL
      AND length(regexp_replace(phone, '\D', '', 'g')) >= 10
    GROUP BY right(regexp_replace(phone, '\D', '', 'g'), 10)
    HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS app_users_phone_digits_uq
      ON app_users (right(regexp_replace(phone, '\D', '', 'g'), 10))
      WHERE phone IS NOT NULL AND length(regexp_replace(phone, '\D', '', 'g')) >= 10;
  END IF;
END $$;
