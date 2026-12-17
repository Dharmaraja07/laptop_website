-- SMARTTECH Universal Computer Sales & Service Management Platform
-- Migration 0009: 100% Free-Tier AI Cache & Rate Limiting (Zero Paid APIs Required)
-- Design:
--   1. ai_cache: stores hashed AI responses so repeated queries cost 0 tokens & return in <50ms.
--   2. ai_rate_limits: lightweight fixed-window rate limiter to protect daily free-tier quotas.
--   3. Strict RLS: both tables are locked to service_role (Edge Functions only); no public REST exposure.

-- ============================================================================
-- 1. AI RESPONSE CACHE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_cache (
  cache_key TEXT PRIMARY KEY,
  task TEXT NOT NULL CHECK (task IN ('product_finder', 'repair_triage', 'faq_support', 'technician_copilot')),
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'ta')),
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  response_json JSONB NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_cache_expires_at
  ON public.ai_cache (expires_at);

CREATE INDEX IF NOT EXISTS idx_ai_cache_task_locale
  ON public.ai_cache (task, locale);

DROP TRIGGER IF EXISTS trg_ai_cache_updated_at ON public.ai_cache;
CREATE TRIGGER trg_ai_cache_updated_at
  BEFORE UPDATE ON public.ai_cache
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ai_cache ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_cache FROM anon, authenticated;
GRANT ALL ON TABLE public.ai_cache TO service_role;

-- ============================================================================
-- 2. AI FREE-TIER QUOTA GUARD (RATE LIMITS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_rate_limits_window_start
  ON public.ai_rate_limits (window_start);

DROP TRIGGER IF EXISTS trg_ai_rate_limits_updated_at ON public.ai_rate_limits;
CREATE TRIGGER trg_ai_rate_limits_updated_at
  BEFORE UPDATE ON public.ai_rate_limits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.ai_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_rate_limits FROM anon, authenticated;
GRANT ALL ON TABLE public.ai_rate_limits TO service_role;

-- ============================================================================
-- 3. CACHE CLEANUP HELPER (OPTIONAL PERIODIC / EDGE INVOCATION)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.cleanup_expired_ai_cache()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER := 0;
BEGIN
  DELETE FROM public.ai_cache WHERE expires_at < NOW();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  DELETE FROM public.ai_rate_limits WHERE window_start < NOW() - INTERVAL '1 day';
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_ai_cache() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_ai_cache() TO service_role;
