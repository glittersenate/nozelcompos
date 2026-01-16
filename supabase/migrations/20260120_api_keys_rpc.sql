-- RPC function for atomic API key usage increment
CREATE OR REPLACE FUNCTION public.increment_api_key_usage(key_id uuid)
RETURNS void AS $$
BEGIN
  UPDATE public.api_keys
  SET api_calls_count = api_calls_count + 1,
      last_used_at = now(),
      updated_at = now()
  WHERE id = key_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute to authenticated role if needed
GRANT EXECUTE ON FUNCTION public.increment_api_key_usage(uuid) TO authenticated;