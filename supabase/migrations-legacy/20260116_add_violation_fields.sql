-- Add combo_violations and industry_context to violations table
ALTER TABLE public.violations 
ADD COLUMN combo_violations text[] DEFAULT '{}',
ADD COLUMN industry_context text;

-- Add index for combo violations queries
CREATE INDEX idx_violations_combo ON public.violations USING GIN(combo_violations);
