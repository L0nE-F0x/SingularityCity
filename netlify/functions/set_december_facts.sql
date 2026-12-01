-- ════════════════════════════════════════════════════════════════════════════
-- set_december_facts.sql — December 2026 rows the anon key cannot write.
--
-- Paste this into the Supabase SQL Editor and run it. Idempotent.
-- The client already shows these values (LAB_TICKER_FALLBACKS and
-- applyFounderCorrections in js/api.js). Running this makes Supabase
-- the source of truth, so the corrections stop depending on the old names.
--
-- Matches only the stale name, so a row that is already updated is left
-- alone. Color is not touched.
-- ════════════════════════════════════════════════════════════════════════════

begin;

-- Preview. Expect Tim Cook / apple, Emad Mostaque / stability,
-- Tang Jie / zhipu_ai (or zhipu), and anthropic ticker null or ANT.
select lab_id, name, role, left(fact, 80) as fact
  from public.founders
 where name in (
        'Tim Cook', 'John Ternus',
        'Emad Mostaque', 'Prem Akkaraju',
        'Tang Jie', 'Zhang Peng'
       )
    or lab_id in ('apple', 'stability', 'zhipu', 'zhipu_ai')
 order by lab_id;

select id, name, ticker
  from public.labs
 where id = 'anthropic';

update public.labs
   set ticker = 'ANT'
 where id = 'anthropic'
   and ticker is distinct from 'ANT';

update public.founders
   set name = 'John Ternus',
       role = 'CEO',
       fact = 'CEO since September 1, 2026. Tim Cook became executive chairman the same day.'
 where name = 'Tim Cook'
   and (lab_id = 'apple' or lab_id is null);

update public.founders
   set name = 'Prem Akkaraju',
       role = 'CEO',
       fact = 'CEO since June 25, 2024. Emad Mostaque resigned on March 23, 2024.'
 where name = 'Emad Mostaque'
   and (lab_id = 'stability' or lab_id is null);

update public.founders
   set name = 'Zhang Peng',
       role = 'CEO',
       fact = 'CEO of Zhipu (Z.ai). Co-founder Tang Jie is chief scientist.'
 where name = 'Tang Jie'
   and lab_id in ('zhipu_ai', 'zhipu');

-- Verify. Expect ANT, John Ternus, Prem Akkaraju, Zhang Peng.
select id, name, ticker
  from public.labs
 where id = 'anthropic';

select lab_id, name, role, fact
  from public.founders
 where lab_id in ('apple', 'stability', 'zhipu', 'zhipu_ai')
    or name in ('John Ternus', 'Prem Akkaraju', 'Zhang Peng')
 order by lab_id;

commit;
