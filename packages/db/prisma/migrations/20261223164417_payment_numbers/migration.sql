-- Receipt numbers come from a sequence, which row-level security's role may not use by default.
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO sellora_shop;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO sellora_shop;
