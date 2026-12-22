-- =====================================================================
--  Kervan — zamanlayıcıyı Render adresine çevir (5 dakikada bir senkron)
--  1) Aşağıdaki SITE_ADRESI satırına Render'daki adresinizi yazın
--     (Render → kervan servisi → sayfanın üstündeki ...onrender.com adresi).
--  2) Tamamını Supabase → SQL Editor'e yapıştırıp Run'a basın.
--  Eski (Vercel) zamanlayıcılar silinir, yenisi kurulur. Tekrar çalıştırılabilir.
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare
  v_site  text := 'https://kervan.onrender.com';   -- SITE_ADRESI (sonunda / olmadan)
  v_token text;
begin
  insert into system_config(key, value) values ('cron_token', encode(gen_random_bytes(24), 'hex')) on conflict (key) do nothing;
  select value into v_token from system_config where key = 'cron_token';
  perform cron.unschedule(jobid) from cron.job where jobname in ('nuance-senkron', 'kervan-senkron');
  perform cron.schedule(
    'kervan-senkron',
    '*/5 * * * *',
    format('select net.http_get(url := %L, timeout_milliseconds := 60000)', rtrim(v_site, '/') || '/api/cron/sync?token=' || v_token)
  );
end $$;

-- Kontrol: "kervan-senkron" satırı görünmeli
select jobname, schedule, active from cron.job;

-- Birkaç dakika sonra sonuç (status_code 200 olmalı):
-- select status_code, created from net._http_response order by created desc limit 5;
