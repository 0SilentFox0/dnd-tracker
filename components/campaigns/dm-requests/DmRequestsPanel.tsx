'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { ErrorState } from '@/components/common/states';
import { HudSection } from '@/components/hud/form';
import { HudCard, HudPanel, HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useAnswerDmRequest, useDmRequests } from '@/lib/hooks/campaigns';
import { formatRelative } from '@/lib/utils/common/format/relative-time';
import type { DmRequest } from '@/types/campaign/campaigns';

function RequestCard({
    request,
    highlighted,
    campaignId,
}: {
    request: DmRequest;
    highlighted: boolean;
    campaignId: string;
}) {
    const t = useTranslations('characters.dmRequests');

    const locale = useLocale();

    const [now] = useState(() => Date.now());

    const answer = useAnswerDmRequest(campaignId);

    const [open, setOpen] = useState(highlighted || !request.answer);

    const [draft, setDraft] = useState(request.answer ?? '');

    return (
        <HudCard
            className={`space-y-2 p-3 ${highlighted ? 'ring-1 ring-hud-accent' : ''}`}
            data-testid={`dm-request-${request.id}`}
        >
            <div className="flex flex-wrap items-center gap-2">
                <p className="hud-sc text-hud-ink">
                    {request.characterName} · {request.spellName}
                </p>
                <HudPill tone={request.answer ? 'meta' : 'accent'}>
                    {request.answer ? t('answered') : t('pending')}
                </HudPill>
                <span className="ml-auto text-xs text-hud-muted">
                    {formatRelative(request.createdAt, locale, now)}
                </span>
            </div>
            <p className="text-sm text-hud-muted">
                {request.question ?? t('noQuestion')}
            </p>
            {request.answer && !open && (
                <p className="text-sm text-hud-ink">{request.answer}</p>
            )}
            {open ? (
                <div className="space-y-2">
                    <Textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        maxLength={2000}
                        aria-label={t('answerLabel')}
                        placeholder={t('answerPlaceholder')}
                    />
                    <Button
                        size="sm"
                        disabled={!draft.trim() || answer.isPending}
                        onClick={() =>
                            answer.mutate({
                                id: request.id,
                                answer: draft.trim(),
                            })
                        }
                    >
                        {request.answer ? t('update') : t('send')}
                    </Button>
                </div>
            ) : (
                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOpen(true)}
                >
                    {t('edit')}
                </Button>
            )}
        </HudCard>
    );
}

export function DmRequestsPanel({ campaignId }: { campaignId: string }) {
    const t = useTranslations('characters.dmRequests');

    const focus = useSearchParams().get('request');

    const { data, isError, error, refetch } = useDmRequests(campaignId);

    if (isError && !data)
        return <ErrorState error={error} onRetry={() => void refetch()} />;

    if (!data?.length) return null;

    return (
        <HudPanel>
            <HudSection title={t('title')}>
                <div className="grid gap-2">
                    {data.map((r) => (
                        <RequestCard
                            key={r.id}
                            request={r}
                            highlighted={r.id === focus}
                            campaignId={campaignId}
                        />
                    ))}
                </div>
            </HudSection>
        </HudPanel>
    );
}
