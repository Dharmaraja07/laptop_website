import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { useFaqs, useLocaleText } from '@/hooks/usePublicData';

type FaqFilter = 'all' | 'sales' | 'service' | 'warranty' | 'billing';

export function FaqPage() {
  const { t } = useTranslation();
  const { pick } = useLocaleText();
  const { data: faqs } = useFaqs();
  const [category, setCategory] = useState<FaqFilter>('all');

  const items = (faqs ?? []).filter((f) => (category === 'all' ? true : f.category === category));

  return (
    <div className="container max-w-3xl py-10 sm:py-14">
      <div className="mb-8 space-y-2 border-b border-border/70 pb-6">
        <Badge variant="secondary">Help &amp; Policies</Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t('faq.title')}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t('faq.subtitle')}
        </p>
      </div>

      <div className="mb-7 flex flex-wrap gap-2">
        {(['all', 'service', 'sales', 'warranty', 'billing'] as FaqFilter[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium capitalize transition-all ${
              category === cat
                ? 'border-secondary bg-secondary text-secondary-foreground shadow-subtle'
                : 'border-border/80 bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground'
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
