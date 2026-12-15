-- What each operator takes on top of pawaPay's 1% (ADR 0029, point 5), measured in pawaPay's sandbox on 2026-12-15 from
-- the wallet before and after each transaction. They started at 0, which made the student's fee too small to pay for the
-- transfers. Only rates still at 0 are set, so a rate entered in the platform console stays.
update private.provider_rates r
set mmo_percent = v.percent, updated_at = now()
from (values
  ('MTN_MOMO_CMR', 'deposit', 0.75),
  ('MTN_MOMO_CMR', 'payout', 0.30),
  ('MTN_MOMO_CMR', 'refund', 0.30),
  ('ORANGE_CMR', 'deposit', 0.77)
) as v (provider, operation, percent)
where r.provider = v.provider and r.operation = v.operation and r.mmo_percent = 0 and r.mmo_fixed_xaf = 0;
-- Orange takes nothing on payouts and refunds: those stay at 0.
