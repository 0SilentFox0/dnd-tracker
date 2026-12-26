'use client';

import { useFormatter, useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { ErrorState } from '@/components/common/states';
import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useCharacterLog } from '@/lib/hooks/characters';
import { useText } from '@/lib/i18n/react/use-text';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';

const LOG_DATE = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
} as const;

export function CharacterLogTab() {
    const t = useTranslations('rest.log');

    const tr = useTranslator();

    const text = useText();

    const format = useFormatter();

    const { campaignId, characterId } = useProfile();

    const log = useCharacterLog(campaignId, characterId);

    const rules = useCampaignRules(campaignId);

    const describeLine = (e: Parameters<typeof describeCharacterLog>[0]) => {
        if (!rules.data) return '';

        const { key, params, textParams } = describeCharacterLog(e, rules.data);

        const resolved = Object.fromEntries(
            Object.entries(textParams ?? {}).map(([k, v]) => {
                const shown = text(v);

                // the texts of a switched-off module are not on the page
                const lost = typeof v !== 'string' && shown === v.message;

                return [k, lost ? '…' : shown];
            })
        );

        return tr(key, { mutationText: '', ...params, ...resolved });
    };

    const entries = log.data?.pages.flatMap((p) => p.entries) ?? [];

    return (
        <HudSection panel title={t('title')}>
            {log.isError && entries.length === 0 && (
                <ErrorState
                    error={log.error}
                    onRetry={() => void log.refetch()}
                />
            )}
            {!log.isError && entries.length === 0 && (
                <p className="py-2 text-center text-sm text-hud-muted">
                    {log.isPending ? t('loading') : t('empty')}
                </p>
            )}
            <ul>
                {entries.map((e) => (
                    <li
                        key={e.id}
                        className="border-b border-hud-rule py-2.5 text-sm break-words text-hud-muted last:border-b-0"
                    >
                        {format.dateTime(new Date(e.createdAt), LOG_DATE)} ·{' '}
                        {e.actor?.displayName ?? t('system')} ·{' '}
                        <span className="text-hud-ink">{describeLine(e)}</span>
                    </li>
                ))}
            </ul>
            {log.hasNextPage && (
                <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    disabled={log.isFetchingNextPage}
                    onClick={() => void log.fetchNextPage()}
                >
                    {t('more')}
                </Button>
            )}
        </HudSection>
    );
}
