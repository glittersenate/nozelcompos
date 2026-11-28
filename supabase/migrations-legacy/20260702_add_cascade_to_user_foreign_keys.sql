ALTER TABLE public.compliance_checks DROP CONSTRAINT IF EXISTS compliance_checks_user_id_fkey;
ALTER TABLE public.compliance_checks
  ADD CONSTRAINT compliance_checks_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users(id)
  ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE public.batch_uploads DROP CONSTRAINT IF EXISTS batch_uploads_user_id_fkey;
ALTER TABLE public.batch_uploads
  ADD CONSTRAINT batch_uploads_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users(id)
  ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE public.analysis_cache DROP CONSTRAINT IF EXISTS analysis_cache_user_id_fkey;
ALTER TABLE public.analysis_cache
  ADD CONSTRAINT analysis_cache_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users(id)
  ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE public.copilot_actions DROP CONSTRAINT IF EXISTS copilot_actions_user_id_fkey;
ALTER TABLE public.copilot_actions
  ADD CONSTRAINT copilot_actions_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users(id)
  ON UPDATE CASCADE ON DELETE CASCADE;
