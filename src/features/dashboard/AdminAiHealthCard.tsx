import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Database, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { AiProviderBadge } from '@/components/shared/AiProviderBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/useToast';
import {
  askFaqWithAi,
  fetchAdminAiStats,
  type AiProviderTag,
} from '@/services/aiService';

export function AdminAiHealthCard() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [purging, setPurging] = useState(false);
  const [testing, setTesting] = useState(false);
  const [lastProbe, setLastProbe] = useState<{
    provider: AiProviderTag;
    cached: boolean;
    answer: string;
  } | null>(null);

  const { data: stats, isFetching } = useQuery({
    queryKey: ['admin-ai-stats'],
    queryFn: () => fetchAdminAiStats(false),
  });

  const handlePurge = async () => {
    setPurging(true);
    try {
      const updated = await fetchAdminAiStats(true);
      if (updated) {
        qc.setQueryData(['admin-ai-stats'], updated);
        toast({
          title: `Purged ${updated.purgedCount} expired AI cache entries`,
          variant: 'success',
        });
      }
    } finally {
      setPurging(false);
    }
  };

  const handleProbe = async () => {
    setTesting(true);
    try {
      const res = await askFaqWithAi({
        question: 'How long is repair warranty valid?',
        faqs: [
          {
            id: 'probe-faq',
            category: 'warranty',
            question: {
              en: 'How long is repair warranty valid?',
              ta: 'பழுது உத்தரவாதம் எவ்வளவு காலம்?',
            },
            answer: {
              en: 'Repairs include 90 to 180 days warranty on replaced parts.',
              ta: 'மாற்றப்பட்ட பாகங்களுக்கு 90 முதல் 180 நாட்கள் உத்தரவாதம் உண்டு.',
            },
          },
        ],
        locale: 'en',
      });
      setLastProbe({
        provider: res.provider,
        cached: res.cached,
        answer: res.answer,
      });
      void qc.invalidateQueries({ queryKey: ['admin-ai-stats'] });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-[#397BFF]" />
            Free AI Cache &amp; Provider Health (\$0 Cost Guard)
          </CardTitle>
          <CardDescription>
            Tracks Supabase response cache savings and active free-tier providers (Groq, Gemini,
            Cloudflare AI) with automatic zero-cost local fallback.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isFetching}
            onClick={() => void qc.invalidateQueries({ queryKey: ['admin-ai-stats'] })}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={testing}
            onClick={() => void handleProbe()}
          >
            <Activity className="h-3.5 w-3.5" />
            {testing ? 'Testing...' : 'Test AI Pipeline'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={purging}
            onClick={() => void handlePurge()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {purging ? 'Purging...' : 'Purge Expired Cache'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-muted/30 p-3.5">
            <p className="text-xs text-muted-foreground">Active Cached Answers</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">
              {stats?.activeEntries ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 p-3.5">
            <p className="text-xs text-muted-foreground">Cache Hits (0 Tokens Spent)</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-success">
              {stats?.totalCacheHits ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 p-3.5">
            <p className="text-xs text-muted-foreground">Configured Free Cloud Keys</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant={stats?.configuredFreeProviders.groq ? 'secondary' : 'outline'}>
                Groq {stats?.configuredFreeProviders.groq ? 'Active' : 'Not Set'}
              </Badge>
              <Badge variant={stats?.configuredFreeProviders.gemini ? 'secondary' : 'outline'}>
                Gemini {stats?.configuredFreeProviders.gemini ? 'Active' : 'Not Set'}
              </Badge>
              <Badge variant={stats?.configuredFreeProviders.cloudflare ? 'secondary' : 'outline'}>
                CF AI {stats?.configuredFreeProviders.cloudflare ? 'Active' : 'Not Set'}
              </Badge>
            </div>
          </div>
        </div>

        {lastProbe ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#397BFF]/25 bg-[#397BFF]/5 p-3 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-foreground">Live Pipeline Probe Result</p>
              <p className="text-muted-foreground">{lastProbe.answer}</p>
            </div>
            <AiProviderBadge provider={lastProbe.provider} cached={lastProbe.cached} />
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Database className="h-3.5 w-3.5" />
            Local Zero-Cost AI engine is always active offline &amp; online even with zero cloud keys set.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
