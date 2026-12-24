'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Network } from 'lucide-react';

import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';

const scenarioHref = (campaignId: string) =>
    `/campaigns/${campaignId}/dm/scenario`;

export function NoPages({ campaignId }: { campaignId: string }) {
    const t = useTranslations('scenarioGraph.empty');

    return (
        <EmptyState
            icon={Network}
            title={t('noPages')}
            action={
                <Button asChild>
                    <Link href={scenarioHref(campaignId)}>
                        {t('noPagesAction')}
                    </Link>
                </Button>
            }
        />
    );
}

/** What the graph leaves out: entities over the limit, too many nodes, pages without mentions. */
export function GraphNotices({
    campaignId,
    limits,
    noEntities,
    onShowAll,
}: {
    campaignId: string;
    limits: {
        truncated: number;
        collapsedLeaves: number;
        entityTotal: number;
        overLimit: boolean;
    };
    noEntities: boolean;
    onShowAll: () => void;
}) {
    const t = useTranslations('scenarioGraph');

    const omitted = limits.truncated + limits.collapsedLeaves;

    return (
        <>
            {omitted > 0 ? (
                <div
                    role="status"
                    className="flex items-center gap-3 rounded-lg border px-3 py-1.5 text-sm"
                >
                    <span>
                        {t('limits.truncated', {
                            shown: limits.entityTotal - omitted,
                            total: limits.entityTotal,
                        })}
                    </span>
                    <Button size="sm" variant="outline" onClick={onShowAll}>
                        {t('limits.showAll')}
                    </Button>
                </div>
            ) : null}
            {limits.overLimit ? (
                <p role="status" className="text-sm text-destructive">
                    {t('limits.overLimit')}
                </p>
            ) : null}
            {noEntities ? (
                <div
                    role="status"
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-dashed bg-card/50 px-3 py-2 text-sm"
                >
                    <Network
                        className="size-4 text-muted-foreground"
                        aria-hidden
                    />
                    <span className="font-medium">{t('empty.noMentions')}</span>
                    <span className="text-muted-foreground">
                        {t('empty.noMentionsHint')}
                    </span>
                    <Button asChild size="sm" variant="outline">
                        <Link href={scenarioHref(campaignId)}>
                            {t('empty.noPagesAction')}
                        </Link>
                    </Button>
                </div>
            ) : null}
        </>
    );
}
