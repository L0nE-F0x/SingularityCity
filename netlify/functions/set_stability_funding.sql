-- Stability's curated total was $350M. The company said on Aug 25, 2026 that
-- funding under CEO Prem Akkaraju (since June 2024) is $232M, including two
-- equity rounds and convertible notes. That is not a lifetime total, and the
-- company did not disclose a valuation, so valuation_m stays 1200.
--
-- The client and the daily updater both max() this row against the code
-- baseline. Leaving 350 here would keep the old number on screen. Run this
-- after the baseline in js/vc_row.js and update-vc-funding.mjs is 232.
-- Idempotent.

update public.vc_funding
   set total_m = 232,
       rounds = 'Series A $150M → 2024 recap → Aug 25, 2026: $76M Series B; $232M under current leadership since June 2024'
 where lab_id = 'stability'
   and total_m is distinct from 232;

select lab_id, total_m, valuation_m, rounds
  from public.vc_funding
 where lab_id = 'stability';
