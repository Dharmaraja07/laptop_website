// Supabase Edge Function: ai-assistant
// 100% Free-Tier Multi-Provider AI Router with Supabase Cache, PII Redaction & Rate Limiting.
// Supported Free Providers (via Edge Function Secrets):
//   1. GROQ_API_KEY        (Groq Free Tier: openai/gpt-oss-20b -> qwen/qwen3.8-27b)
//   2. GEMINI_API_KEY      (Google AI Studio Free Tier: gemini-3.6-flash, supports photo triage)
//   3. CF_ACCOUNT_ID + CF_API_TOKEN (Cloudflare Workers AI Free Tier: 10,000 Neurons/day)
// If no keys are configured or daily free quotas are reached, returns fallbackRequired: true
// so the client uses its built-in 0-cost local engine seamlessly.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type AiTask =
  | 'product_finder'
  | 'repair_triage'
  | 'faq_support'
  | 'technician_copilot'
  | 'cms_writer'
  | 'admin_stats';
type Locale = 'en' | 'ta';

interface CompactProduct {
  id: string;
  slug: string;
  name: string;
  category: string;
  brand: string;
  price: number;
  stock: number;
  specs?: string;
}

interface CompactService {
  slug: string;
  name: string;
  deviceType: string;
  priceMin: number;
  priceMax?: number;
}

interface CompactFaq {
  id: string;
  category: string;
  question: string;
  answer: string;
}

interface AiRequestPayload {
  task: AiTask;
  locale?: Locale;
  query: string;
  purgeExpired?: boolean;
  imageBase64?: string;
  imageMimeType?: string;
  context?: {
    products?: CompactProduct[];
    services?: CompactService[];
    faqs?: CompactFaq[];
    device?: {
      category?: string;
      brand?: string;
      model?: string;
    };
    spareParts?: string[];
  };
}

const STAFF_ROLES = new Set([
  'super_admin',
  'admin',
  'manager',
  'technician',
  'sales_staff',
  'inventory_staff',
]);

const CACHE_TTL_HOURS: Record<AiTask, number> = {
  product_finder: 24,
  repair_triage: 72,
  faq_support: 72,
  technician_copilot: 12,
  cms_writer: 24,
  admin_stats: 1,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function redactPii(text: string): string {
  const preserved: string[] = [];
  const withIdsProtected = text.replace(/\b(?:SRV|ORD)-\d{4}-\d{4,8}\b/gi, (match) => {
    const idx = preserved.push(match) - 1;
    return `__SAFEID_${idx}__`;
  });

  const redacted = withIdsProtected
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi, '[gstin]')
    .replace(/(?:\+?\d[\d\s-]{8,14}\d)/g, '[phone]')
    .trim();

  return redacted.replace(/__SAFEID_(\d+)__/g, (_, i) => preserved[Number(i)] ?? '');
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildPrompts(
  task: AiTask,
  locale: Locale,
  cleanQuery: string,
  context: AiRequestPayload['context']
): { system: string; user: string } {
  const langRule =
    locale === 'ta'
      ? 'Respond in clear natural Tamil (with English technical terms like RAM, SSD, NVMe where natural).'
      : 'Respond in concise, helpful English.';

  if (task === 'product_finder') {
    const products = (context?.products ?? []).slice(0, 8);
    return {
      system: `You are SMARTTECH Hardware Advisor. ${langRule} ONLY recommend from the provided products list. Never invent prices or specs. Return ONLY valid JSON with keys: {"summary": string, "filters": {"categorySlug": string|null, "brand": string|null, "priceBand": "all"|"under-15k"|"15k-50k"|"50k-120k"|"above-120k", "inStockOnly": boolean, "keywords": string[]}, "recommendedSlugs": string[]}.`,
      user: `Customer need: "${cleanQuery}"\nCandidate products JSON: ${JSON.stringify(products)}`,
    };
  }

  if (task === 'repair_triage') {
    const services = (context?.services ?? []).slice(0, 10);
    return {
      system: `You are SMARTTECH Certified Computer Repair Triage Assistant. ${langRule} Analyze symptoms (and image if provided). Return ONLY valid JSON with keys: {"summary": string, "deviceCategory": "laptop"|"desktop"|"printer"|"monitor"|"networking"|"other", "suggestedServiceSlug": string|null, "urgency": "low"|"normal"|"high"|"urgent", "probableCauses": string[], "customerTips": string[]}. Keep arrays max 3 concise items.`,
      user: `Device: ${JSON.stringify(context?.device ?? {})}\nSymptom: "${cleanQuery}"\nAvailable service categories: ${JSON.stringify(services)}`,
    };
  }

  if (task === 'faq_support') {
    const faqs = (context?.faqs ?? []).slice(0, 6);
    return {
      system: `You are SMARTTECH Support Assistant. ${langRule} Answer strictly from the provided FAQs. If the query contains a ticket like SRV-YYYY-NNNNNN, tell them to open Track Repair. Return ONLY valid JSON with keys: {"answer": string, "matchedFaqIds": string[], "detectedTicketNumber": string|null}.`,
      user: `Question: "${cleanQuery}"\nFAQs: ${JSON.stringify(faqs)}`,
    };
  }

  if (task === 'cms_writer') {
    return {
      system:
        'You are SMARTTECH Bilingual CMS Copywriter. Generate concise, accurate English and Tamil copy from the input topic or hardware specs. Return ONLY valid JSON with keys: {"titleEn": string, "titleTa": string, "bodyEn": string, "bodyTa": string}.',
      user: `Topic / specs: "${cleanQuery}"`,
    };
  }

  // technician_copilot
  const spareParts = (context?.spareParts ?? []).slice(0, 12);
  return {
    system: `You are SMARTTECH Lab Diagnostic Copilot for repair technicians. ${langRule} Do not include personal data. Return ONLY valid JSON with keys: {"findings": string, "recommendedAction": string, "checklist": string[], "suggestedParts": string[]}. Keep checklist max 4 steps.`,
    user: `Device: ${JSON.stringify(context?.device ?? {})}\nReported issue: "${cleanQuery}"\nAvailable spare part keywords: ${JSON.stringify(spareParts)}`,
  };
}

async function callGroq(
  system: string,
  user: string
): Promise<{ data: Record<string, unknown>; model: string } | null> {
  const apiKey = Deno.env.get('GROQ_API_KEY');
  if (!apiKey) return null;

  const primary = Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-20b';
  const models = Array.from(new Set([primary, 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b']));

  for (const model of models) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 360,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      });

      if (!res.ok) continue;
      const json = await res.json();
      const text = json?.choices?.[0]?.message?.content;
      if (typeof text !== 'string') continue;
      const parsed = extractJsonObject(text);
      if (parsed) return { data: parsed, model };
    } catch {
      continue;
    }
  }
  return null;
}

async function callGemini(
  system: string,
  user: string,
  imageBase64?: string,
  imageMimeType?: string
): Promise<{ data: Record<string, unknown>; model: string } | null> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return null;

  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.6-flash';
  const parts: Array<Record<string, unknown>> = [{ text: `${system}\n\n${user}` }];

  if (imageBase64 && imageMimeType && imageBase64.length <= 650_000) {
    parts.push({
      inline_data: {
        mime_type: imageMimeType,
        data: imageBase64,
      },
    });
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 380,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!res.ok) return null;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== 'string') return null;
    const parsed = extractJsonObject(text);
    return parsed ? { data: parsed, model } : null;
  } catch {
    return null;
  }
}

async function callCloudflareAi(
  system: string,
  user: string
): Promise<{ data: Record<string, unknown>; model: string } | null> {
  const accountId = Deno.env.get('CF_ACCOUNT_ID');
  const token = Deno.env.get('CF_API_TOKEN');
  if (!accountId || !token) return null;

  const model = Deno.env.get('CF_MODEL') || '@cf/meta/llama-3.1-8b-instruct-fast';
  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          max_tokens: 360,
          temperature: 0.2,
        }),
      }
    );

    if (!res.ok) return null;
    const json = await res.json();
    const text = json?.result?.response;
    if (typeof text !== 'string') return null;
    const parsed = extractJsonObject(text);
    return parsed ? { data: parsed, model } : null;
  } catch {
    return null;
  }
}

async function checkRateLimit(
  adminClient: ReturnType<typeof createClient>,
  bucketKey: string,
  maxRequests = 25,
  windowMinutes = 10
): Promise<boolean> {
  const now = new Date();
  const windowCutoff = new Date(now.getTime() - windowMinutes * 60 * 1000);

  const { data: existing } = await adminClient
    .from('ai_rate_limits')
    .select('window_start, request_count')
    .eq('bucket_key', bucketKey)
    .maybeSingle();

  if (!existing || new Date(existing.window_start) < windowCutoff) {
    await adminClient.from('ai_rate_limits').upsert({
      bucket_key: bucketKey,
      window_start: now.toISOString(),
      request_count: 1,
    });
    return true;
  }

  if (existing.request_count >= maxRequests) {
    return false;
  }

  await adminClient
    .from('ai_rate_limits')
    .update({ request_count: existing.request_count + 1 })
    .eq('bucket_key', bucketKey);
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const body = (await req.json()) as AiRequestPayload;
    const task = body?.task;
    const locale: Locale = body?.locale === 'ta' ? 'ta' : 'en';
    const rawQuery = typeof body?.query === 'string' ? body.query.slice(0, 600).trim() : '';

    if (
      !task ||
      ![
        'product_finder',
        'repair_triage',
        'faq_support',
        'technician_copilot',
        'cms_writer',
        'admin_stats',
      ].includes(task) ||
      (task !== 'admin_stats' && rawQuery.length < 2)
    ) {
      return jsonResponse({ error: 'Valid task and query (min 2 chars) are required' }, 400);
    }

    // Staff-only / Admin-only gate for internal tasks
    let callerId: string | null = null;
    const authHeader = req.headers.get('Authorization');
    if (task === 'technician_copilot' || task === 'cms_writer' || task === 'admin_stats') {
      if (!authHeader) {
        return jsonResponse({ error: 'Authorization required for staff AI tools' }, 401);
      }
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const {
        data: { user },
        error: userErr,
      } = await userClient.auth.getUser();
      if (userErr || !user) {
        return jsonResponse({ error: 'Unauthorized' }, 401);
      }
      callerId = user.id;

      const { data: profile } = await userClient
        .from('profiles')
        .select('is_active, roles:role_id ( slug )')
        .eq('id', user.id)
        .single();
      const roleObj = Array.isArray(profile?.roles) ? profile?.roles[0] : profile?.roles;
      const roleSlug = String(roleObj?.slug ?? '');
      if (!profile?.is_active || !STAFF_ROLES.has(roleSlug)) {
        return jsonResponse({ error: 'Forbidden: Staff role required' }, 403);
      }
      if (task === 'admin_stats' && !['super_admin', 'admin', 'manager'].includes(roleSlug)) {
        return jsonResponse({ error: 'Forbidden: Admin or Manager role required' }, 403);
      }
    }

    if (task === 'admin_stats') {
      let purgedCount = 0;
      if (body.purgeExpired) {
        const { data: deleted } = await adminClient.rpc('cleanup_expired_ai_cache');
        purgedCount = Number(deleted ?? 0);
      }

      const { data: rows } = await adminClient
        .from('ai_cache')
        .select('task, provider, hit_count, expires_at');

      const nowMs = Date.now();
      const allRows = rows ?? [];
      const activeEntries = allRows.filter((r) => new Date(r.expires_at).getTime() > nowMs).length;
      const totalHits = allRows.reduce((sum, r) => sum + Number(r.hit_count ?? 0), 0);
      const byProvider: Record<string, number> = {};
      for (const r of allRows) {
        const p = String(r.provider || 'unknown');
        byProvider[p] = (byProvider[p] ?? 0) + 1;
      }

      return jsonResponse({
        provider: 'supabase-cache',
        cached: false,
        fallbackRequired: false,
        result: {
          totalEntries: allRows.length,
          activeEntries,
          totalCacheHits: totalHits,
          purgedCount,
          byProvider,
          configuredFreeProviders: {
            groq: Boolean(Deno.env.get('GROQ_API_KEY')),
            gemini: Boolean(Deno.env.get('GEMINI_API_KEY')),
            cloudflare: Boolean(Deno.env.get('CF_ACCOUNT_ID') && Deno.env.get('CF_API_TOKEN')),
          },
        },
      });
    }

    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('cf-connecting-ip') ||
      'anon';
    const rateBucket = await sha256Hex(`${task}:${callerId ?? clientIp}`);
    const allowed = await checkRateLimit(adminClient, rateBucket);
    if (!allowed) {
      return jsonResponse({
        provider: 'local-fallback',
        model: 'rate-limit-guard',
        cached: false,
        fallbackRequired: true,
        reason: 'Free rate limit window reached; using local zero-cost engine.',
      });
    }

    const cleanQuery = redactPii(rawQuery);
    const hasImage = Boolean(body.imageBase64 && body.imageMimeType);

    // 1. Check Supabase Cache (zero tokens, <50ms) when no image is attached
    const contextFingerprint = JSON.stringify({
      p: (body.context?.products ?? []).map((p) => p.slug),
      s: (body.context?.services ?? []).map((s) => s.slug),
      f: (body.context?.faqs ?? []).map((f) => f.id),
      d: body.context?.device ?? null,
    });
    const cacheKey = await sha256Hex(`${task}:${locale}:${cleanQuery.toLowerCase()}:${contextFingerprint}`);

    if (!hasImage) {
      const { data: cachedRow } = await adminClient
        .from('ai_cache')
        .select('provider, model, response_json, hit_count, expires_at')
        .eq('cache_key', cacheKey)
        .maybeSingle();

      if (cachedRow && new Date(cachedRow.expires_at) > new Date()) {
        await adminClient
          .from('ai_cache')
          .update({ hit_count: (cachedRow.hit_count ?? 0) + 1 })
          .eq('cache_key', cacheKey);

        return jsonResponse({
          provider: cachedRow.provider,
          model: cachedRow.model,
          cached: true,
          fallbackRequired: false,
          result: cachedRow.response_json,
        });
      }
    }

    // 2. Build compact prompt & cascade across strictly free-tier providers
    const { system, user } = buildPrompts(task, locale, cleanQuery, body.context);

    let providerName = '';
    let providerResult: { data: Record<string, unknown>; model: string } | null = null;

    if (hasImage) {
      providerResult = await callGemini(system, user, body.imageBase64, body.imageMimeType);
      if (providerResult) providerName = 'gemini-free';
    } else {
      providerResult = await callGroq(system, user);
      if (providerResult) {
        providerName = 'groq-free';
      } else {
        providerResult = await callGemini(system, user);
        if (providerResult) {
          providerName = 'gemini-free';
        } else {
          providerResult = await callCloudflareAi(system, user);
          if (providerResult) providerName = 'cloudflare-free';
        }
      }
    }

    if (!providerResult) {
      return jsonResponse({
        provider: 'local-fallback',
        model: 'zero-cost-deterministic',
        cached: false,
        fallbackRequired: true,
      });
    }

    // 3. Persist in Supabase Cache so next identical query costs 0 tokens
    if (!hasImage) {
      const ttlHours = CACHE_TTL_HOURS[task] ?? 24;
      const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000).toISOString();
      await adminClient.from('ai_cache').upsert({
        cache_key: cacheKey,
        task,
        locale,
        provider: providerName,
        model: providerResult.model,
        response_json: providerResult.data,
        hit_count: 1,
        expires_at: expiresAt,
      });
    }

    return jsonResponse({
      provider: providerName,
      model: providerResult.model,
      cached: false,
      fallbackRequired: false,
      result: providerResult.data,
    });
  } catch (err) {
    return jsonResponse(
      {
        provider: 'local-fallback',
        model: 'zero-cost-deterministic',
        cached: false,
        fallbackRequired: true,
        error: err instanceof Error ? err.message : 'Internal error',
      },
      200
    );
  }
});
