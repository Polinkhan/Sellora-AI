-- Shops covered by one plan use the same credits, which belong to the shop that pays.
CREATE FUNCTION credit_shop() RETURNS text LANGUAGE sql STABLE AS $$
  SELECT COALESCE((SELECT s."parentId" FROM subscriptions s WHERE s."shopId" = current_setting('app.shop_id', true)), current_setting('app.shop_id', true))
$$;
DROP POLICY own_shop ON credit_grants;
CREATE POLICY own_shop ON credit_grants TO sellora_shop USING ("shopId" = credit_shop()) WITH CHECK ("shopId" = credit_shop());
DROP POLICY own_shop ON credit_ledger;
CREATE POLICY own_shop ON credit_ledger TO sellora_shop USING ("shopId" = credit_shop()) WITH CHECK ("shopId" = credit_shop());
