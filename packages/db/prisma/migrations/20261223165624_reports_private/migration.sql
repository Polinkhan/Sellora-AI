-- Shops must not learn who complained about them.
REVOKE ALL ON "reports" FROM sellora_shop;
REVOKE INSERT, UPDATE, DELETE ON "switches" FROM sellora_shop;
