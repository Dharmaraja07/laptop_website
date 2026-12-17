import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { AiProviderTag } from '@/services/aiService';

const PROVIDER_LABELS: Record<AiProviderTag, string> = {
  'local-zero-cost': 'Instant Local AI ($0)',
  'groq-free': 'Groq Free AI',
  'gemini-free': 'Gemini Free AI',
  'cloudflare-free': 'Cloudflare Free AI',
};

export function AiProviderBadge({
  provider,
  cached,
}: {
  provider: AiProviderTag;
  cached?: boolean;
}) {
  return (
    <Badge variant="outline" className="gap-1.5 border-[#397BFF]/30 bg-[#397BFF]/5 text-[11px] font-medium text-[#397BFF]">
      <Sparkles className="h-3 w-3" />
      <span>{PROVIDER_LABELS[provider]}</span>
      {cached ? <span className="text-muted-foreground">• Cached</span> : null}
    </Badge>
  );
}
