-- Requests about one shop run as this role (see PrismaService in the API). PostgreSQL then hides
-- every other shop's rows, even from a query that forgets its shopId filter. Jobs, sign-in and
-- public pages keep the owner's rights.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sellora_shop') THEN
    CREATE ROLE sellora_shop NOLOGIN;
  END IF;
END $$;
GRANT sellora_shop TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO sellora_shop;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sellora_shop;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO sellora_shop;
REVOKE ALL ON sessions, otp_codes FROM sellora_shop;
-- "prisma migrate dev" replays migrations on an empty copy that has no _prisma_migrations table.
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    REVOKE ALL ON _prisma_migrations FROM sellora_shop;
  END IF;
END $$;
REVOKE INSERT, UPDATE, DELETE ON users FROM sellora_shop;

ALTER TABLE shops ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_shop ON shops TO sellora_shop
  USING (id = current_setting('app.shop_id', true)) WITH CHECK (id = current_setting('app.shop_id', true));

-- Protects every table that has a "shopId" and isn't protected yet. scripts/migrate.sh calls it
-- at the end of every migration, and an API test fails if a table was missed.
CREATE FUNCTION protect_shop_tables() RETURNS void LANGUAGE plpgsql AS $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.table_name FROM information_schema.columns c
    WHERE c.table_schema = 'public' AND c.column_name = 'shopId'
      AND NOT EXISTS (SELECT FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.table_name AND p.policyname = 'own_shop')
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own_shop ON %I TO sellora_shop USING ("shopId" = current_setting(''app.shop_id'', true)) WITH CHECK ("shopId" = current_setting(''app.shop_id'', true))', t);
  END LOOP;
END $$;
SELECT protect_shop_tables();
