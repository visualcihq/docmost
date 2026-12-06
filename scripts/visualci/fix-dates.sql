-- Sets every timestamp in the seeded database to 15 Jan 2026, 10:00 UTC (expiry
-- times excepted), so "edited 2 hours ago" reads the same on every run.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type LIKE 'timestamp%'
      AND column_name NOT LIKE '%expire%'
  LOOP
    EXECUTE format('UPDATE %I SET %I = %L WHERE %I IS NOT NULL',
      c.table_name, c.column_name, '2026-01-15 10:00:00+00', c.column_name);
  END LOOP;
END $$;
