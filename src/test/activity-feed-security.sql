-- Run this read-only regression query against Lovable Cloud.
-- Every case must return passed = true.
WITH cases(label, kind, who, message, expected) AS (VALUES
 ('masked signup', 'customer', 'C***', 'joined and opened a demo account', true),
 ('unnamed signup', 'customer', 'Customer', 'joined and opened a demo account', true),
 ('open demo trade', 'trade', 'C***', 'opened a demo BUY trade, 1.00 lots EUR/USD', true),
 ('closed demo trade', 'trade', 'C***', 'closed a demo EUR/USD trade (+$1,000.00 simulated)', true),
 ('demo deposit', 'deposit', 'C***', 'requested a demo deposit of $100.00', true),
 ('approved demo withdrawal', 'withdrawal', 'C***', 'had a demo withdrawal of $100.00 approved', true),
 ('full name blocked', 'customer', 'Chris Freeman', 'joined and opened a demo account', false),
 ('email blocked', 'customer', 'person@example.com', 'joined and opened a demo account', false),
 ('private message blocked', 'trade', 'C***', 'Email person@example.com for account details', false),
 ('appended contact blocked', 'deposit', 'C***', 'requested a demo deposit of $100.00 person@example.com', false),
 ('mismatched kind blocked', 'customer', 'C***', 'requested a demo deposit of $100.00', false),
 ('unknown kind blocked', 'private', 'C***', 'joined and opened a demo account', false),
 ('null blocked', 'customer', null, 'joined and opened a demo account', false)
)
SELECT label, public.is_public_activity_safe(kind, who, message) = expected AS passed
FROM cases;
