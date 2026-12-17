import { useState } from 'react';
import { SearchCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AiProviderBadge } from '@/components/shared/AiProviderBadge';
import { PageHeader } from '@/components/shared/TechMotion';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFaqs, useLocaleText } from '@/hooks/usePublicData';
import { askFaqWithAi, type FaqSupportResult } from '@/services/aiService';

type FaqFilter = 'all' | 'sales' | 'service' | 'warranty' | 'billing';

export function FaqPage() {
  const { t, i18n } = useTranslation();
  const { pick } = useLocaleText();
  const locale = i18n.language === 'ta' ? 'ta' : 'en';
  const { data: faqs } = useFaqs();
  const [category, setCategory] = useState<FaqFilter>('all');
  const [question, setQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<FaqSupportResult | null>(null);

  const items = (faqs ?? []).filter((f) => (category === 'all' ? true : f.category === category));

  const handleAsk = async () => {
    const trimmed = question.trim();
    if (trimmed.length < 2) return;
    setAiLoading(true);
    try {
      const res = await askFaqWithAi({
        question: trimmed,
        faqs: faqs ?? [],
        locale,
      });
      setAiAnswer(res);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="container max-w-3xl py-10 sm:py-14">
      <PageHeader
        badge={<Badge variant="secondary">Help &amp; Policies</Badge>}
        title={t('faq.title')}
        subtitle={t('faq.subtitle')}
      />

      {/* Free AI FAQ & Ticket Assistant */}
      <div className="mb-7 rounded-2xl border border-[#397BFF]/25 bg-[#397BFF]/[0.05] p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="h-4 w-4 text-[#397BFF]" />
            <span>{t('ai.faqTitle')}</span>
          </div>
          {aiAnswer ? (
            <AiProviderBadge provider={aiAnswer.provider} cached={aiAnswer.cached} />
          ) : null}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk();
          }}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <Input
            aria-label={t('ai.faqTitle')}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('ai.faqPlaceholder')}
            className="flex-1 bg-background/80"
          />
          <Button type="submit" variant="secondary" disabled={aiLoading || question.trim().length < 2}>
            <Sparkles className="h-4 w-4" />
            {aiLoading ? t('ai.analyzing') : t('ai.askFaq')}
          </Button>
        </form>
        {aiAnswer ? (
          <div className="mt-3 space-y-2 rounded-xl border border-border/70 bg-background/80 p-3 text-xs">
            <p className="leading-relaxed text-foreground">{aiAnswer.answer}</p>
            {aiAnswer.detectedTicketNumber ? (
              <Button asChild size="sm" variant="outline">
                <Link to={`/track-repair?ticket=${encodeURIComponent(aiAnswer.detectedTicketNumber)}`}>
                  <SearchCheck className="h-3.5 w-3.5" />
                  Track {aiAnswer.detectedTicketNumber}
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mb-7 flex flex-wrap gap-2">
        {(['all', 'service', 'sales', 'warranty', 'billing'] as FaqFilter[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium capitalize transition-all ${
              category === cat
                ? 'border-[#397BFF] bg-[#397BFF] text-white shadow-glow'
                : 'border-border/80 bg-card text-muted-foreground hover:border-[#397BFF]/40 hover:text-foreground dark:border-white/[0.08] dark:bg-[#101624]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <Accordion type="single" collapsible className="space-y-3">
        {items.map((faq) => (
          <AccordionItem key={faq.id} value={faq.id}>
            <AccordionTrigger>{pick(faq.question)}</AccordionTrigger>
            <AccordionContent>{pick(faq.answer)}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
