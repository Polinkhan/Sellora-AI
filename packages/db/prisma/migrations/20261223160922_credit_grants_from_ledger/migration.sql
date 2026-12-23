-- Shops made before credit_grants keep what they had left of their trial credits.
INSERT INTO credit_grants (id, "shopId", kind, amount, remaining, "expiresAt")
SELECT 'grant_' || s.id, s.id, 'trial', b.total, b.total, sub."periodEnd"
FROM shops s
JOIN (SELECT "shopId", sum(delta)::int AS total FROM credit_ledger GROUP BY "shopId") b ON b."shopId" = s.id AND b.total > 0
LEFT JOIN subscriptions sub ON sub."shopId" = s.id;
