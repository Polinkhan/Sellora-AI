-- Raw events hold every shop's data, so no shop's requests may read them.
REVOKE ALL ON webhook_events FROM sellora_shop;
-- Orders from before messages existed must not send any.
UPDATE order_events SET "handledAt" = "createdAt" WHERE "handledAt" IS NULL;
