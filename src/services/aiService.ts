import { z } from 'zod';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Brand, DeviceCategory, FaqItem, Product, ProductCategory, ServiceCategory, SupportedLocale } from '@/types/domain';

export type AiProviderTag =
  | 'local-zero-cost'
  | 'groq-free'
  | 'gemini-free'
  | 'cloudflare-free';

export type AiPriceBand = 'all' | 'under-15k' | '15k-50k' | '50k-120k' | 'above-120k';

export interface ProductFinderResult {
  summary: string;
  provider: AiProviderTag;
  cached: boolean;
  filters: {
    categorySlug: string | null;
    brand: string | null;
    priceBand: AiPriceBand;
    maxPrice: number | null;
    inStockOnly: boolean;
    offersOnly: boolean;
    searchKeywords: string[];
  };
  recommendedProducts: Product[];
}

export interface RepairTriageResult {
  summary: string;
  provider: AiProviderTag;
  cached: boolean;
  deviceCategory: DeviceCategory;
  suggestedServiceSlug: string | null;
  suggestedService: ServiceCategory | null;
  urgency: 'low' | 'normal' | 'high' | 'urgent';
  probableCauses: string[];
  customerTips: string[];
}

export interface FaqSupportResult {
  answer: string;
  provider: AiProviderTag;
  cached: boolean;
  matchedFaqs: FaqItem[];
  detectedTicketNumber: string | null;
}

export interface TechnicianCopilotResult {
  findings: string;
  recommendedAction: string;
  checklist: string[];
  suggestedParts: string[];
  provider: AiProviderTag;
  cached: boolean;
}

export interface BilingualCopyResult {
  titleEn: string;
  titleTa: string;
  bodyEn: string;
  bodyTa: string;
  provider: AiProviderTag;
  cached: boolean;
}

export interface AdminAiStatsResult {
  totalEntries: number;
  activeEntries: number;
  totalCacheHits: number;
  purgedCount: number;
  byProvider: Record<string, number>;
  configuredFreeProviders: {
    groq: boolean;
    gemini: boolean;
    cloudflare: boolean;
  };
}

const productFinderCloudSchema = z.object({
  summary: z.string().min(1),
  filters: z
    .object({
      categorySlug: z.string().nullable().optional(),
      brand: z.string().nullable().optional(),
      priceBand: z
        .enum(['all', 'under-15k', '15k-50k', '50k-120k', 'above-120k'])
        .optional()
        .default('all'),
      inStockOnly: z.boolean().optional().default(false),
      keywords: z.array(z.string()).optional().default([]),
    })
    .optional(),
  recommendedSlugs: z.array(z.string()).optional().default([]),
});

const repairTriageCloudSchema = z.object({
  summary: z.string().min(1),
  deviceCategory: z
    .enum(['laptop', 'desktop', 'printer', 'monitor', 'networking', 'other'])
    .optional()
    .default('laptop'),
  suggestedServiceSlug: z.string().nullable().optional(),
  urgency: z.enum(['low', 'normal', 'high', 'urgent']).optional().default('normal'),
  probableCauses: z.array(z.string()).optional().default([]),
  customerTips: z.array(z.string()).optional().default([]),
});

const faqSupportCloudSchema = z.object({
  answer: z.string().min(1),
  matchedFaqIds: z.array(z.string()).optional().default([]),
  detectedTicketNumber: z.string().nullable().optional(),
});

const technicianCopilotCloudSchema = z.object({
  findings: z.string().min(1),
  recommendedAction: z.string().min(1),
  checklist: z.array(z.string()).optional().default([]),
  suggestedParts: z.array(z.string()).optional().default([]),
});

const cmsWriterCloudSchema = z.object({
  titleEn: z.string().min(1),
  titleTa: z.string().min(1),
  bodyEn: z.string().min(1),
  bodyTa: z.string().min(1),
});

const adminAiStatsCloudSchema = z.object({
  totalEntries: z.number(),
  activeEntries: z.number(),
  totalCacheHits: z.number(),
  purgedCount: z.number().optional().default(0),
  byProvider: z.record(z.number()).optional().default({}),
  configuredFreeProviders: z.object({
    groq: z.boolean(),
    gemini: z.boolean(),
    cloudflare: z.boolean(),
  }),
});

export function redactPii(text: string): string {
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

function normalizeProvider(raw: unknown): AiProviderTag {
  if (raw === 'groq-free' || raw === 'gemini-free' || raw === 'cloudflare-free') {
    return raw;
  }
  return 'local-zero-cost';
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

const USE_CASE_KEYWORDS: Record<string, string[]> = {
  coding: ['16gb', '32gb', 'ssd', 'nvme', 'thinkpad', 'probook', 'latitude', 'i5', 'i7', 'ryzen', 'ultra'],
  developer: ['16gb', '32gb', 'ssd', 'nvme', 'i7', 'ryzen', 'ultra', 'thinkpad'],
  programming: ['16gb', 'ssd', 'i5', 'i7', 'ryzen', 'laptop'],
  gaming: ['rtx', 'gpu', 'nvidia', '16gb', '144hz', 'gaming', 'ryzen', 'i7'],
  editing: ['rtx', '32gb', '16gb', '1tb', 'ssd', 'color', 'monitor', 'workstation'],
  video: ['rtx', 'gpu', '32gb', '16gb', '1tb', 'ssd', 'workstation'],
  office: ['laptop', 'desktop', 'printer', 'duplex', 'wifi', 'ssd'],
  student: ['laptop', '8gb', '16gb', 'ssd', 'battery'],
  business: ['thinkpad', 'latitude', 'probook', 'windows', 'pro', 'warranty'],
  printing: ['printer', 'ecotank', 'laser', 'duplex', 'ink', 'thermal'],
};

const CATEGORY_SYNONYMS: Array<{ slugHint: string[]; keywords: string[] }> = [
  { slugHint: ['laptop'], keywords: ['laptop', 'laptops', 'notebook', 'ultrabook', 'macbook', 'thinkpad', 'லேப்டாப்'] },
  { slugHint: ['desktop'], keywords: ['desktop', 'desktops', 'workstation', 'tower', 'mini pc', 'all-in-one', 'pc', 'டெஸ்க்டாப்'] },
  { slugHint: ['printer'], keywords: ['printer', 'printers', 'ecotank', 'laser', 'inkjet', 'scanner', 'pos printer', 'பிரிண்டர்'] },
  { slugHint: ['monitor'], keywords: ['monitor', 'monitors', 'display', 'screen', '4k', '144hz', 'மானிட்டர்'] },
  { slugHint: ['accessories', 'storage', 'memory', 'networking'], keywords: ['ssd', 'nvme', 'ram', 'ddr4', 'ddr5', 'keyboard', 'mouse', 'ups', 'router', 'charger', 'adapter'] },
];

function parseBudget(q: string): { priceBand: AiPriceBand; maxPrice: number | null } {
  const lower = q.toLowerCase().replace(/,/g, '');

  const underLakh = lower.match(/(?:under|below|less than|within|max|upto|up to|<)\s*₹?\s*(\d+(?:\.\d+)?)\s*(lakh|lac|l)\b/);
  if (underLakh) {
    const val = Math.round(Number(underLakh[1]) * 100000);
    return {
      priceBand: val <= 15000 ? 'under-15k' : val <= 50000 ? '15k-50k' : val <= 120000 ? '50k-120k' : 'all',
      maxPrice: val,
    };
  }

  const underK = lower.match(/(?:under|below|less than|within|max|upto|up to|<)\s*₹?\s*(\d+(?:\.\d+)?)\s*k\b/);
  if (underK) {
    const val = Math.round(Number(underK[1]) * 1000);
    return {
      priceBand: val <= 15000 ? 'under-15k' : val <= 50000 ? '15k-50k' : val <= 120000 ? '50k-120k' : 'all',
      maxPrice: val,
    };
  }

  const underRaw = lower.match(/(?:under|below|less than|within|max|upto|up to|<)\s*₹?\s*(\d{4,6})\b/);
  if (underRaw) {
    const val = Number(underRaw[1]);
    return {
      priceBand: val <= 15000 ? 'under-15k' : val <= 50000 ? '15k-50k' : val <= 120000 ? '50k-120k' : 'all',
      maxPrice: val,
    };
  }

  if (/\b(?:above|over|premium|flagship)\s*₹?\s*(?:1\.2\s*l|120\s*k|120000|1\s*lakh)\b/.test(lower)) {
    return { priceBand: 'above-120k', maxPrice: null };
  }

  return { priceBand: 'all', maxPrice: null };
}

export function runLocalProductFinder(
  query: string,
  products: Product[],
  categories: ProductCategory[],
  brands: Brand[],
  locale: SupportedLocale
): ProductFinderResult {
  const lower = query.toLowerCase();
  const tokens = tokenize(query);
  const { priceBand, maxPrice } = parseBudget(query);

  // Detect brand
  const matchedBrand =
    brands.find((b) => lower.includes(b.name.toLowerCase()))?.name.toLowerCase() ?? null;

  // Detect category from existing category slugs or synonyms
  let matchedCategorySlug: string | null = null;
  for (const cat of categories) {
    if (
      lower.includes(cat.slug.toLowerCase()) ||
      lower.includes(cat.name.en.toLowerCase()) ||
      (cat.name.ta && lower.includes(cat.name.ta.toLowerCase()))
    ) {
      matchedCategorySlug = cat.slug;
      break;
    }
  }
  if (!matchedCategorySlug) {
    for (const group of CATEGORY_SYNONYMS) {
      if (group.keywords.some((kw) => lower.includes(kw))) {
        const hit = categories.find((c) => group.slugHint.some((h) => c.slug.includes(h)));
        if (hit) {
          matchedCategorySlug = hit.slug;
          break;
        }
      }
    }
  }

  const inStockOnly = /\b(in stock|ready|available|today|immediate)\b/i.test(lower);
  const offersOnly = /\b(offer|offers|deal|deals|discount|sale)\b/i.test(lower);

  // Expand use-case terms
  const expandedTokens = new Set<string>(tokens);
  for (const [useCase, extra] of Object.entries(USE_CASE_KEYWORDS)) {
    if (lower.includes(useCase)) {
      extra.forEach((k) => expandedTokens.add(k));
    }
  }

  const stopWords = new Set([
    'for', 'with', 'and', 'the', 'under', 'below', 'best', 'good', 'need', 'want', 'show', 'me',
    'find', 'above', 'over', 'less', 'than', 'in', 'stock', 'price', 'rs', 'inr', 'budget',
  ]);
  const searchKeywords = Array.from(expandedTokens).filter(
    (t) => !stopWords.has(t) && !/^\d+k?$/.test(t)
  );

  // Score candidate products
  const scored = products
    .map((product) => {
      let score = 0;
      if (offersOnly && !product.isOffer) return { product, score: -1 };
      if (inStockOnly && product.stockQuantity <= 0) return { product, score: -1 };
      if (maxPrice !== null && product.basePrice > maxPrice) return { product, score: -1 };

      if (matchedCategorySlug) {
        if (product.categorySlug === matchedCategorySlug) score += 8;
        else score -= 3;
      }
      if (matchedBrand) {
        if (product.brandName.toLowerCase() === matchedBrand) score += 8;
        else score -= 3;
      }

      const haystack = [
        product.name.en,
        product.name.ta,
        product.brandName,
        product.categorySlug,
        product.shortDescription.en,
        product.description.en,
        ...Object.entries(product.specifications).map(([k, v]) => `${k} ${v}`),
        ...(product.variants?.map((v) => v.variantName) ?? []),
      ]
        .join(' ')
        .toLowerCase();

      for (const kw of searchKeywords) {
        if (haystack.includes(kw)) score += 3;
      }
      if (product.stockQuantity > 0) score += 1;
      if (product.isFeatured) score += 0.5;

      return { product, score };
    })
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || a.product.basePrice - b.product.basePrice);

  const topMatches = scored.slice(0, 3).map((s) => s.product);

  const summary =
    topMatches.length > 0
      ? locale === 'ta'
        ? `உங்கள் தேவைக்கு ஏற்ப ${topMatches.length} சிறந்த பொருட்கள் கண்டறியப்பட்டன (${topMatches.map((p) => p.name.ta || p.name.en).join(', ')}).`
        : `Found ${scored.length} matching hardware option${scored.length === 1 ? '' : 's'}${maxPrice ? ` within ₹${maxPrice.toLocaleString('en-IN')}` : ''}. Top picks: ${topMatches.map((p) => p.name.en).join(', ')}.`
      : locale === 'ta'
        ? 'நேரடி பொருத்தம் இல்லை — பட்ஜெட் அல்லது வகை வடிகட்டிகளைத் தளர்த்திப் பார்க்கவும்.'
        : 'No exact inventory match found for those constraints. Try widening the price band or brand filter.';

  return {
    summary,
    provider: 'local-zero-cost',
    cached: false,
    filters: {
      categorySlug: matchedCategorySlug,
      brand: matchedBrand,
      priceBand,
      maxPrice,
      inStockOnly,
      offersOnly,
      searchKeywords: tokens.filter((t) => !stopWords.has(t) && !/^\d+k?$/.test(t)).slice(0, 4),
    },
    recommendedProducts: topMatches,
  };
}

interface SymptomRule {
  keywords: string[];
  deviceCategory?: DeviceCategory;
  serviceSlugHints: string[];
  urgency: 'low' | 'normal' | 'high' | 'urgent';
  causesEn: string[];
  causesTa: string[];
  tipsEn: string[];
  tipsTa: string[];
}

const SYMPTOM_RULES: SymptomRule[] = [
  {
    keywords: ['water', 'spill', 'liquid', 'coffee', 'tea', 'rain', 'wet', 'தண்ணீர்', 'நீர்'],
    deviceCategory: 'laptop',
    serviceSlugHints: ['liquid', 'motherboard', 'chip'],
    urgency: 'urgent',
    causesEn: ['Liquid residue causing short circuit or corrosion on motherboard rails'],
    causesTa: ['திரவம் சிந்தியதால் மதர்போர்டு சர்க்யூட்டில் மின்கசிவு அல்லது அரிப்பு ஏற்படலாம்'],
    tipsEn: [
      'Power off immediately and unplug the charger — do NOT try turning it on.',
      'Keep laptop tilted open to drain moisture and bring it in as soon as possible.',
    ],
    tipsTa: [
      'உடனே சாதனத்தை அணைத்து சார்ஜரை அகற்றவும் — மீண்டும் ஆன் செய்ய வேண்டாம்.',
      'ஈரம் வடிய சாய்வாக வைத்து விரைவில் சேவை மையத்திற்கு கொண்டு வாருங்கள்.',
    ],
  },
  {
    keywords: ['burn', 'smoke', 'spark', 'smell', 'புகை', 'தீப்பொறி'],
    urgency: 'urgent',
    serviceSlugHints: ['motherboard', 'power', 'chip'],
    urgencyReason: undefined,
    causesEn: ['Shorted power IC, MOSFET, or damaged DC-in / PSU rail'],
    causesTa: ['பவர் IC, MOSFET அல்லது மின்சார பகுதியில் ஷார்ட் சர்க்யூட்'],
    tipsEn: ['Disconnect power immediately and do not reconnect the adapter.'],
    tipsTa: ['உடனே மின் இணைப்பை துண்டித்து அடாப்டரை பயன்படுத்த வேண்டாம்.'],
  } as SymptomRule,
  {
    keywords: ['screen', 'display', 'flicker', 'cracked', 'broken', 'lines', 'black', 'backlight', 'திரை', 'உடைந்து'],
    deviceCategory: 'laptop',
    serviceSlugHints: ['screen', 'display', 'hinge'],
    urgency: 'high',
    causesEn: ['Damaged LCD/OLED panel, loose eDP display cable, or backlight circuit fault'],
    causesTa: ['திரை பேனல் சேதம், தளர்ந்த eDP கேபிள் அல்லது பேக்லைட் கோளாறு'],
    tipsEn: ['Avoid pressing on the lid or closing the laptop over debris.'],
    tipsTa: ['திரையில் அழுத்தம் கொடுக்காமல் கவனமாக கொண்டு வாருங்கள்.'],
  },
  {
    keywords: ['battery', 'charge', 'charging', 'plug', 'adapter', 'drain', 'swollen', 'பேட்டரி', 'சார்ஜ்'],
    deviceCategory: 'laptop',
    serviceSlugHints: ['battery', 'charging', 'power'],
    urgency: 'high',
    causesEn: ['Degraded battery cells, faulty USB-C/DC charging port, or adapter rail fault'],
    causesTa: ['பலவீனமான பேட்டரி, சார்ஜிங் போர்ட் அல்லது அடாப்டர் கோளாறு'],
    tipsEn: ['Bring your original charger/adapter along so we can test both together.'],
    tipsTa: ['சோதனைக்காக உங்கள் அசல் சார்ஜரையும் உடன் கொண்டு வாருங்கள்.'],
  },
  {
    keywords: ['no power', 'dead', 'not turning on', 'won\'t turn on', 'boot', 'ஆன் ஆகவில்லை'],
    serviceSlugHints: ['motherboard', 'power', 'diagnostic'],
    urgency: 'high',
    causesEn: ['Motherboard power rail short, corrupted BIOS, or failed PSU/battery'],
    causesTa: ['மதர்போர்டு பவர் கோளாறு, BIOS பிழை அல்லது பேட்டரி/SMPS பழுது'],
    tipsEn: ['Note if any LED blinks or fan spins when pressing the power button.'],
    tipsTa: ['பவர் பட்டனை அழுத்தும்போது LED அல்லது ஃபேன் ஓடுகிறதா என கவனிக்கவும்.'],
  },
  {
    keywords: ['heat', 'overheat', 'fan', 'noise', 'loud', 'thermal', 'shutdown', 'சூடு', 'சத்தம்'],
    serviceSlugHints: ['thermal', 'cleaning', 'fan', 'cooling'],
    urgency: 'normal',
    causesEn: ['Dried thermal paste, dust-clogged heatsink fins, or worn cooling fan bearing'],
    causesTa: ['உலர்ந்த தெர்மல் பேஸ்ட், தூசி அடைத்த வெப்ப வெளியேற்றி அல்லது ஃபேன் தேய்மானம்'],
    tipsEn: ['Avoid blocking bottom air vents on beds or cushions before service.'],
    tipsTa: ['மெத்தை அல்லது தலையணை மீது வைத்து பயன்படுத்துவதை தவிர்க்கவும்.'],
  },
  {
    keywords: ['slow', 'hang', 'freeze', 'ssd', 'ram', 'windows', 'os', 'bsod', 'blue screen', 'virus', 'மெதுவாக'],
    serviceSlugHints: ['upgrade', 'os', 'ssd', 'software', 'data'],
    urgency: 'normal',
    causesEn: ['Aging HDD/full SSD, low RAM capacity, or corrupted OS/driver state'],
    causesTa: ['பழைய HDD / நிரம்பிய SSD, குறைந்த RAM அல்லது OS பிழை'],
    tipsEn: ['Back up critical Desktop/Documents files if the system still boots, or mention backup in notes.'],
    tipsTa: ['முடிந்தால் முக்கிய கோப்புகளை காப்புப் பிரதி எடுக்கவும் அல்லது குறிப்பில் தெரிவிக்கவும்.'],
  },
  {
    keywords: ['printer', 'jam', 'ink', 'toner', 'printhead', 'streak', 'paper', 'பிரிண்டர்', 'மை'],
    deviceCategory: 'printer',
    serviceSlugHints: ['printer', 'printhead', 'toner'],
    urgency: 'normal',
    causesEn: ['Clogged printhead nozzles, worn pickup rollers, or fuser assembly issue'],
    causesTa: ['அடைபட்ட பிரிண்ட்ஹெட், தேய்ந்த பேப்பர் ரோலர் அல்லது ஃபியூசர் கோளாறு'],
    tipsEn: ['Keep printer upright during transport so ink tanks do not leak.'],
    tipsTa: ['இங்க் கசியாமல் இருக்க பிரிண்டரை நேராக வைத்து கொண்டு வாருங்கள்.'],
  },
  {
    keywords: ['keyboard', 'key', 'keys', 'touchpad', 'trackpad', 'hinge', 'கீபோர்டு'],
    deviceCategory: 'laptop',
    serviceSlugHints: ['keyboard', 'hinge', 'body'],
    urgency: 'normal',
    causesEn: ['Worn keyboard membrane, loose ribbon cable, or broken chassis hinge mount'],
    causesTa: ['கீபோர்டு மெம்பிரேன் பழுது, கேபிள் தளர்வு அல்லது ஹிஞ்ச் உடைப்பு'],
    tipsEn: ['Do not force a stiff hinge open/closed to avoid cracking the display bezel.'],
    tipsTa: ['கடினமான ஹிஞ்சை வலுக்கட்டாயமாக மூட வேண்டாம்.'],
  },
];

export function runLocalRepairTriage(
  symptom: string,
  deviceInfo: { category?: DeviceCategory; brand?: string; model?: string },
  services: ServiceCategory[],
  locale: SupportedLocale
): RepairTriageResult {
  const lower = symptom.toLowerCase();
  const matchedRules = SYMPTOM_RULES.filter((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );

  const primaryRule = matchedRules[0];
  const deviceCategory: DeviceCategory =
    deviceInfo.category || primaryRule?.deviceCategory || 'laptop';

  // Find best matching ServiceCategory
  let suggestedService: ServiceCategory | null = null;
  if (primaryRule && services.length > 0) {
    suggestedService =
      services.find((srv) =>
        primaryRule.serviceSlugHints.some(
          (hint) =>
            srv.slug.toLowerCase().includes(hint) ||
            srv.name.en.toLowerCase().includes(hint)
        )
      ) ?? null;
  }
  if (!suggestedService && services.length > 0) {
    suggestedService =
      services.find((srv) => srv.deviceType === deviceCategory) ?? services[0] ?? null;
  }

  const urgency = matchedRules.reduce<'low' | 'normal' | 'high' | 'urgent'>((acc, r) => {
    const rank = { low: 0, normal: 1, high: 2, urgent: 3 };
    return rank[r.urgency] > rank[acc] ? r.urgency : acc;
  }, primaryRule?.urgency ?? 'normal');

  const probableCauses =
    matchedRules.length > 0
      ? matchedRules.flatMap((r) => (locale === 'ta' ? r.causesTa : r.causesEn)).slice(0, 3)
      : [
          locale === 'ta'
            ? 'முழுமையான வன்பொருள் & மின்னழுத்த ஆய்வு தேவை'
            : 'Full bench diagnostic inspection needed to isolate hardware vs. software fault',
        ];

  const customerTips =
    matchedRules.length > 0
      ? matchedRules.flatMap((r) => (locale === 'ta' ? r.tipsTa : r.tipsEn)).slice(0, 3)
      : [
          locale === 'ta'
            ? 'முக்கிய தரவுகளை காப்புப் பிரதி எடுக்கவும்; சார்ஜரையும் உடன் கொண்டு வாருங்கள்.'
            : 'Mention any recent drops, updates, or backup preferences in the notes below.',
        ];

  const summary =
    locale === 'ta'
      ? `${suggestedService ? `பரிந்துரைக்கப்பட்ட சேவை: ${suggestedService.name.ta || suggestedService.name.en}. ` : ''}அவசர நிலை: ${urgency.toUpperCase()}.`
      : `${suggestedService ? `Suggested service: ${suggestedService.name.en}. ` : ''}Priority assessment: ${urgency.toUpperCase()}.`;

  return {
    summary,
    provider: 'local-zero-cost',
    cached: false,
    deviceCategory,
    suggestedServiceSlug: suggestedService?.slug ?? null,
    suggestedService,
    urgency,
    probableCauses,
    customerTips,
  };
}

export function runLocalFaqHelper(
  question: string,
  faqs: FaqItem[],
  locale: SupportedLocale
): FaqSupportResult {
  const ticketMatch = question.toUpperCase().match(/\bSRV-\d{4}-\d{4,8}\b/);
  const detectedTicketNumber = ticketMatch ? ticketMatch[0] : null;

  const qTokens = tokenize(question);
  const scored = faqs
    .map((faq) => {
      const text = `${faq.question.en} ${faq.question.ta} ${faq.answer.en} ${faq.answer.ta} ${faq.category}`.toLowerCase();
      let score = 0;
      for (const tok of qTokens) {
        if (text.includes(tok)) score += 2;
      }
      if (faq.question.en.toLowerCase().includes(question.toLowerCase().trim())) score += 6;
      return { faq, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const matchedFaqs = scored.slice(0, 3).map((s) => s.faq);

  let answer: string;
  if (detectedTicketNumber) {
    answer =
      locale === 'ta'
        ? `உங்கள் டிக்கெட் எண் ${detectedTicketNumber} கண்டறியப்பட்டது. நேரடி நிலையைப் பார்க்க Track Repair பக்கத்திற்குச் செல்லவும்.`
        : `Detected service ticket ${detectedTicketNumber}. Open Track Repair with your ticket number and 6-character token to view live progress.`;
  } else if (matchedFaqs.length > 0) {
    const top = matchedFaqs[0];
    answer = locale === 'ta' ? top.answer.ta || top.answer.en : top.answer.en;
  } else {
    answer =
      locale === 'ta'
        ? 'நேரடி பதில் கிடைக்கவில்லை. கீழே உள்ள கேள்விகளைப் பார்க்கவும் அல்லது எங்களைத் தொடர்பு கொள்ளவும்.'
        : 'No direct FAQ match found. Browse the categories below or reach out via our Contact page for a specific quote.';
  }

  return {
    answer,
    provider: 'local-zero-cost',
    cached: false,
    matchedFaqs,
    detectedTicketNumber,
  };
}

export function runLocalTechnicianCopilot(
  device: { category?: string; brand?: string; model?: string },
  reportedIssue: string,
  spareParts: Array<{ name: string; sku: string }>,
  locale: SupportedLocale
): TechnicianCopilotResult {
  const lower = reportedIssue.toLowerCase();
  const matchedRules = SYMPTOM_RULES.filter((rule) =>
    rule.keywords.some((kw) => lower.includes(kw))
  );

  const partMatches = spareParts
    .filter((part) => {
      const pLower = part.name.toLowerCase();
      return (
        matchedRules.some((r) => r.keywords.some((kw) => pLower.includes(kw))) ||
        tokenize(reportedIssue).some((tok) => tok.length >= 3 && pLower.includes(tok))
      );
    })
    .slice(0, 4)
    .map((p) => `${p.name} (${p.sku})`);

  const findings =
    matchedRules.length > 0
      ? matchedRules.flatMap((r) => (locale === 'ta' ? r.causesTa : r.causesEn)).join('; ')
      : locale === 'ta'
        ? `${device.brand || ''} ${device.model || ''} சாதனத்திற்கான முழு பெஞ்ச் ஆய்வு தேவை.`
        : `Reported symptom on ${device.brand || 'device'} ${device.model || ''} requires power-rail, thermal, and storage health verification.`;

  const checklist = [
    'Verify visual condition, screws, and liquid-contact indicators before power-on.',
    'Check DC-in / battery voltage and current draw on bench supply.',
    'Run storage SMART + RAM health + thermal stress check.',
    'Document estimate items for customer approval before part replacement.',
  ];

  const recommendedAction =
    matchedRules.some((r) => r.urgency === 'urgent')
      ? 'URGENT: Disconnect battery first, inspect motherboard under microscope for short/corrosion, clean ultrasonically before testing rails.'
      : 'Perform targeted component isolation, confirm spare part compatibility in inventory, and submit repair estimate for approval.';

  return {
    findings,
    recommendedAction,
    checklist,
    suggestedParts: partMatches,
    provider: 'local-zero-cost',
    cached: false,
  };
}

export async function compressImageForFreeAi(
  file: File,
  maxDimension = 768
): Promise<{ base64: string; mimeType: string } | null> {
  if (typeof window === 'undefined' || !file.type.startsWith('image/')) return null;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        const base64 = dataUrl.split(',')[1] || '';
        URL.revokeObjectURL(objectUrl);
        resolve(base64 ? { base64, mimeType: 'image/jpeg' } : null);
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

async function invokeFreeAiEdge(payload: Record<string, unknown>): Promise<{
  provider: AiProviderTag;
  cached: boolean;
  fallbackRequired: boolean;
  result?: unknown;
} | null> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!isOnline || !isSupabaseConfigured || !supabase) {
    return null;
  }

  try {
    const { data, error } = await supabase.functions.invoke('ai-assistant', {
      body: payload,
    });
    if (error || !data) return null;
    const obj = data as Record<string, unknown>;
    return {
      provider: normalizeProvider(obj.provider),
      cached: Boolean(obj.cached),
      fallbackRequired: Boolean(obj.fallbackRequired),
      result: obj.result,
    };
  } catch {
    return null;
  }
}

export async function findProductsWithAi(params: {
  query: string;
  products: Product[];
  categories: ProductCategory[];
  brands: Brand[];
  locale: SupportedLocale;
  useCloud?: boolean;
}): Promise<ProductFinderResult> {
  const cleanQuery = redactPii(params.query);
  const localResult = runLocalProductFinder(
    cleanQuery,
    params.products,
    params.categories,
    params.brands,
    params.locale
  );

  if (params.useCloud === false || cleanQuery.length < 3) {
    return localResult;
  }

  // RAG-lite: pass only top 8 candidate items in ultra-compact JSON to keep tokens tiny
  const candidates = (
    localResult.recommendedProducts.length > 0
      ? localResult.recommendedProducts
      : params.products.slice(0, 6)
  ).slice(0, 8);

  const cloud = await invokeFreeAiEdge({
    task: 'product_finder',
    locale: params.locale,
    query: cleanQuery,
    context: {
      products: candidates.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: params.locale === 'ta' ? p.name.ta || p.name.en : p.name.en,
        category: p.categorySlug,
        brand: p.brandName,
        price: p.basePrice,
        stock: p.stockQuantity,
        specs: Object.entries(p.specifications)
          .slice(0, 4)
          .map(([k, v]) => `${k}:${v}`)
          .join(', '),
      })),
    },
  });

  if (!cloud || cloud.fallbackRequired || !cloud.result) {
    return localResult;
  }

  const parsed = productFinderCloudSchema.safeParse(cloud.result);
  if (!parsed.success) {
    return localResult;
  }

  const recommendedFromCloud = parsed.data.recommendedSlugs
    .map((slug) => params.products.find((p) => p.slug === slug))
    .filter((p): p is Product => Boolean(p));

  const categorySlugValid =
    parsed.data.filters?.categorySlug &&
    params.categories.some((c) => c.slug === parsed.data.filters?.categorySlug)
      ? parsed.data.filters.categorySlug
      : localResult.filters.categorySlug;

  const brandValid =
    parsed.data.filters?.brand &&
    params.brands.some((b) => b.name.toLowerCase() === parsed.data.filters?.brand?.toLowerCase())
      ? parsed.data.filters.brand.toLowerCase()
      : localResult.filters.brand;

  return {
    summary: parsed.data.summary,
    provider: cloud.provider,
    cached: cloud.cached,
    filters: {
      categorySlug: categorySlugValid ?? null,
      brand: brandValid ?? null,
      priceBand: parsed.data.filters?.priceBand ?? localResult.filters.priceBand,
      maxPrice: localResult.filters.maxPrice,
      inStockOnly: parsed.data.filters?.inStockOnly ?? localResult.filters.inStockOnly,
      offersOnly: localResult.filters.offersOnly,
      searchKeywords:
        parsed.data.filters?.keywords?.length
          ? parsed.data.filters.keywords.slice(0, 4)
          : localResult.filters.searchKeywords,
    },
    recommendedProducts:
      recommendedFromCloud.length > 0 ? recommendedFromCloud : localResult.recommendedProducts,
  };
}

export async function triageRepairWithAi(params: {
  symptom: string;
  device: { category?: DeviceCategory; brand?: string; model?: string };
  services: ServiceCategory[];
  locale: SupportedLocale;
  image?: { base64: string; mimeType: string } | null;
  useCloud?: boolean;
}): Promise<RepairTriageResult> {
  const cleanSymptom = redactPii(params.symptom);
  const localResult = runLocalRepairTriage(
    cleanSymptom,
    params.device,
    params.services,
    params.locale
  );

  if (params.useCloud === false || (cleanSymptom.length < 4 && !params.image)) {
    return localResult;
  }

  const cloud = await invokeFreeAiEdge({
    task: 'repair_triage',
    locale: params.locale,
    query: cleanSymptom || 'Analyze uploaded device symptom image',
    imageBase64: params.image?.base64,
    imageMimeType: params.image?.mimeType,
    context: {
      device: params.device,
      services: params.services.slice(0, 10).map((s) => ({
        slug: s.slug,
        name: params.locale === 'ta' ? s.name.ta || s.name.en : s.name.en,
        deviceType: s.deviceType,
        priceMin: s.priceMin,
        priceMax: s.priceMax,
      })),
    },
  });

  if (!cloud || cloud.fallbackRequired || !cloud.result) {
    return localResult;
  }

  const parsed = repairTriageCloudSchema.safeParse(cloud.result);
  if (!parsed.success) {
    return localResult;
  }

  const matchedService =
    (parsed.data.suggestedServiceSlug
      ? params.services.find((s) => s.slug === parsed.data.suggestedServiceSlug)
      : null) ?? localResult.suggestedService;

  return {
    summary: parsed.data.summary,
    provider: cloud.provider,
    cached: cloud.cached,
    deviceCategory: parsed.data.deviceCategory ?? localResult.deviceCategory,
    suggestedServiceSlug: matchedService?.slug ?? null,
    suggestedService: matchedService,
    urgency: parsed.data.urgency ?? localResult.urgency,
    probableCauses:
      parsed.data.probableCauses.length > 0 ? parsed.data.probableCauses : localResult.probableCauses,
    customerTips:
      parsed.data.customerTips.length > 0 ? parsed.data.customerTips : localResult.customerTips,
  };
}

export async function askFaqWithAi(params: {
  question: string;
  faqs: FaqItem[];
  locale: SupportedLocale;
  useCloud?: boolean;
}): Promise<FaqSupportResult> {
  const cleanQuestion = redactPii(params.question);
  const localResult = runLocalFaqHelper(cleanQuestion, params.faqs, params.locale);

  if (params.useCloud === false || cleanQuestion.length < 3 || localResult.detectedTicketNumber) {
    return localResult;
  }

  const contextFaqs = (
    localResult.matchedFaqs.length > 0 ? localResult.matchedFaqs : params.faqs.slice(0, 5)
  ).slice(0, 6);

  const cloud = await invokeFreeAiEdge({
    task: 'faq_support',
    locale: params.locale,
    query: cleanQuestion,
    context: {
      faqs: contextFaqs.map((f) => ({
        id: f.id,
        category: f.category,
        question: params.locale === 'ta' ? f.question.ta || f.question.en : f.question.en,
        answer: params.locale === 'ta' ? f.answer.ta || f.answer.en : f.answer.en,
      })),
    },
  });

  if (!cloud || cloud.fallbackRequired || !cloud.result) {
    return localResult;
  }

  const parsed = faqSupportCloudSchema.safeParse(cloud.result);
  if (!parsed.success) {
    return localResult;
  }

  const matchedFromCloud = parsed.data.matchedFaqIds
    .map((id) => params.faqs.find((f) => f.id === id))
    .filter((f): f is FaqItem => Boolean(f));

  return {
    answer: parsed.data.answer,
    provider: cloud.provider,
    cached: cloud.cached,
    matchedFaqs: matchedFromCloud.length > 0 ? matchedFromCloud : localResult.matchedFaqs,
    detectedTicketNumber:
      parsed.data.detectedTicketNumber ?? localResult.detectedTicketNumber,
  };
}

export async function suggestDiagnosisWithAi(params: {
  device: { category?: string; brand?: string; model?: string };
  reportedIssue: string;
  spareParts: Array<{ name: string; sku: string }>;
  locale: SupportedLocale;
  useCloud?: boolean;
}): Promise<TechnicianCopilotResult> {
  const cleanIssue = redactPii(params.reportedIssue);
  const localResult = runLocalTechnicianCopilot(
    params.device,
    cleanIssue,
    params.spareParts,
    params.locale
  );

  if (params.useCloud === false || cleanIssue.length < 4) {
    return localResult;
  }

  const cloud = await invokeFreeAiEdge({
    task: 'technician_copilot',
    locale: params.locale,
    query: cleanIssue,
    context: {
      device: params.device,
      spareParts: params.spareParts.slice(0, 12).map((p) => `${p.name} (${p.sku})`),
    },
  });

  if (!cloud || cloud.fallbackRequired || !cloud.result) {
    return localResult;
  }

  const parsed = technicianCopilotCloudSchema.safeParse(cloud.result);
  if (!parsed.success) {
    return localResult;
  }

  return {
    findings: parsed.data.findings,
    recommendedAction: parsed.data.recommendedAction,
    checklist: parsed.data.checklist.length > 0 ? parsed.data.checklist : localResult.checklist,
    suggestedParts:
      parsed.data.suggestedParts.length > 0
        ? parsed.data.suggestedParts
        : localResult.suggestedParts,
    provider: cloud.provider,
    cached: cloud.cached,
  };
}

export async function generateBilingualCopyWithAi(topic: string): Promise<BilingualCopyResult> {
  const cleanTopic = redactPii(topic);
  const localFallback: BilingualCopyResult = {
    titleEn: cleanTopic,
    titleTa: cleanTopic,
    bodyEn: `${cleanTopic} — backed by SMARTTECH certified testing, GST billing, and transparent warranty support.`,
    bodyTa: `${cleanTopic} — SMARTTECH சான்றளிக்கப்பட்ட பரிசோதனை, GST பில்லிங் மற்றும் உத்தரவாத ஆதரவுடன் வழங்கப்படுகிறது.`,
    provider: 'local-zero-cost',
    cached: false,
  };

  if (cleanTopic.length < 3) return localFallback;

  const cloud = await invokeFreeAiEdge({
    task: 'cms_writer',
    locale: 'en',
    query: cleanTopic,
  });

  if (!cloud || cloud.fallbackRequired || !cloud.result) {
    return localFallback;
  }

  const parsed = cmsWriterCloudSchema.safeParse(cloud.result);
  if (!parsed.success) return localFallback;

  return {
    ...parsed.data,
    provider: cloud.provider,
    cached: cloud.cached,
  };
}

export async function fetchAdminAiStats(purgeExpired = false): Promise<AdminAiStatsResult | null> {
  const cloud = await invokeFreeAiEdge({
    task: 'admin_stats',
    query: 'stats',
    purgeExpired,
  });

  if (!cloud || cloud.fallbackRequired || !cloud.result) {
    return null;
  }

  const parsed = adminAiStatsCloudSchema.safeParse(cloud.result);
  return parsed.success ? parsed.data : null;
}
