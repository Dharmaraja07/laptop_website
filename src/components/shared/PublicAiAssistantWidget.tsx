import { useState } from 'react';
import { Mic, MicOff, SearchCheck, Sparkles, Wrench, Laptop, HelpCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AiProviderBadge } from '@/components/shared/AiProviderBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  useBrands,
  useFaqs,
  useLocaleText,
  useProductCategories,
  useProducts,
  useServices,
} from '@/hooks/usePublicData';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import {
  askFaqWithAi,
  findProductsWithAi,
  triageRepairWithAi,
  type FaqSupportResult,
  type ProductFinderResult,
  type RepairTriageResult,
} from '@/services/aiService';
import { formatCurrency } from '@/utils/format';

type AssistantMode = 'products' | 'repair' | 'faq';

export function PublicAiAssistantWidget() {
  const { t, i18n } = useTranslation();
  const { pick } = useLocaleText();
  const locale = i18n.language === 'ta' ? 'ta' : 'en';

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AssistantMode>('products');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const [productResult, setProductResult] = useState<ProductFinderResult | null>(null);
  const [repairResult, setRepairResult] = useState<RepairTriageResult | null>(null);
  const [faqResult, setFaqResult] = useState<FaqSupportResult | null>(null);

  const { data: products = [] } = useProducts();
  const { data: categories = [] } = useProductCategories();
  const { data: brands = [] } = useBrands();
  const { data: services = [] } = useServices();
  const { data: faqs = [] } = useFaqs();

  const runAssistant = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (q.length < 2) return;
    setLoading(true);
    try {
      if (mode === 'products') {
        const res = await findProductsWithAi({ query: q, products, categories, brands, locale });
        setProductResult(res);
      } else if (mode === 'repair') {
        const res = await triageRepairWithAi({
          symptom: q,
          device: {},
          services,
          locale,
        });
        setRepairResult(res);
      } else {
        const res = await askFaqWithAi({ question: q, faqs, locale });
        setFaqResult(res);
      }
    } finally {
      setLoading(false);
    }
  };

  const voice = useVoiceInput(locale, (transcript) => {
    setQuery(transcript);
    void runAssistant(transcript);
  });

  const activeProvider =
    mode === 'products'
      ? productResult
      : mode === 'repair'
        ? repairResult
        : faqResult;

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        onClick={() => setOpen(true)}
        aria-label={t('ai.widgetButton')}
        className="fixed bottom-20 right-4 z-40 rounded-full px-4 py-2.5 shadow-elevated ring-2 ring-[#397BFF]/25 md:bottom-6 md:right-6"
      >
        <Sparkles className="h-4 w-4" />
        <span className="text-xs font-semibold">{t('ai.widgetButton')}</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#397BFF]" />
              {t('ai.widgetTitle')}
            </DialogTitle>
            <DialogDescription>{t('ai.widgetSubtitle')}</DialogDescription>
          </DialogHeader>

          {/* Mode Selector */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'products', label: t('ai.modeHardware'), icon: Laptop },
                { id: 'repair', label: t('ai.modeRepair'), icon: Wrench },
                { id: 'faq', label: t('ai.modeFaq'), icon: HelpCircle },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors ${
                    mode === tab.id
                      ? 'border-[#397BFF] bg-[#397BFF]/10 text-[#397BFF]'
                      : 'border-border/80 bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runAssistant();
            }}
            className="flex gap-2"
          >
            <Input
              aria-label="Ask SMARTTECH AI query"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'products'
                  ? t('ai.productFinderPlaceholder')
                  : mode === 'repair'
                    ? 'e.g., Laptop screen flickering or battery drains fast'
                    : t('ai.faqPlaceholder')
              }
              className="flex-1"
            />
            {voice.isSupported ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={voice.toggleListening}
                aria-label={t('ai.voiceInput')}
              >
                {voice.isListening ? (
                  <MicOff className="h-4 w-4 text-destructive" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </Button>
            ) : null}
            <Button type="submit" variant="secondary" disabled={loading || query.trim().length < 2}>
              {loading ? t('ai.analyzing') : t('ai.askFaq')}
            </Button>
          </form>

          {activeProvider ? (
            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/30 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <AiProviderBadge
                  provider={activeProvider.provider}
                  cached={activeProvider.cached}
                />
                {mode === 'repair' && repairResult ? (
                  <Badge
                    variant={
                      repairResult.urgency === 'urgent' || repairResult.urgency === 'high'
                        ? 'destructive'
                        : 'secondary'
                    }
                    className="uppercase"
                  >
                    {repairResult.urgency}
                  </Badge>
                ) : null}
              </div>

              {mode === 'products' && productResult ? (
                <div className="space-y-2">
                  <p className="font-medium text-foreground">{productResult.summary}</p>
                  {productResult.recommendedProducts.map((item) => (
                    <Link
                      key={item.id}
                      to={`/products/${item.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between rounded-lg border border-border/70 bg-background px-3 py-2 hover:border-[#397BFF]"
                    >
                      <span className="font-medium text-foreground">{pick(item.name)}</span>
                      <span className="font-mono font-semibold text-secondary">
                        {formatCurrency(item.basePrice)}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : null}

              {mode === 'repair' && repairResult ? (
                <div className="space-y-2">
                  <p className="font-medium text-foreground">{repairResult.summary}</p>
                  <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
                    {repairResult.probableCauses.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  <Button asChild size="sm" variant="secondary" onClick={() => setOpen(false)}>
                    <Link
                      to={`/book-service?device=${encodeURIComponent(repairResult.deviceCategory)}${
                        repairResult.suggestedServiceSlug
                          ? `&service=${encodeURIComponent(repairResult.suggestedServiceSlug)}`
                          : ''
                      }`}
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      {t('common.bookNow')}
                    </Link>
                  </Button>
                </div>
              ) : null}

              {mode === 'faq' && faqResult ? (
                <div className="space-y-2">
                  <p className="leading-relaxed text-foreground">{faqResult.answer}</p>
                  {faqResult.detectedTicketNumber ? (
                    <Button asChild size="sm" variant="outline" onClick={() => setOpen(false)}>
                      <Link
                        to={`/track-repair?ticket=${encodeURIComponent(faqResult.detectedTicketNumber)}`}
                      >
                        <SearchCheck className="h-3.5 w-3.5" />
                        Track {faqResult.detectedTicketNumber}
                      </Link>
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
