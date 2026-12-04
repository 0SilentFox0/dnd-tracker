'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { GameClockBadge } from '@/components/campaigns/clock/GameClockBadge';
import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { useGameClock } from '@/lib/hooks/campaigns';
import { useRemoveSheetEffect } from '@/lib/hooks/characters';
import { liveSheetEffects } from '@/lib/utils/characters/sheet-effects/remaining';

export function SheetEffectsList() {
    const t = useTranslations('characterProfile.sheetEffects');

    const { campaignId, characterId, sheet } = useProfile();

    const clock = useGameClock(campaignId);

    const remove = useRemoveSheetEffect(campaignId, characterId);

    const live = liveSheetEffects(
        sheet.sheetEffects ?? [],
        clock.data?.gameMinutes
    );

    if (live.length === 0) return null;

    const canRemove = sheet.viewer.isOwner || sheet.viewer.isDM;

    return (
        <HudSection panel title={t('title')}>
            <GameClockBadge campaignId={campaignId} />
            <ul className="text-sm">
                {live.map(({ entry, left }) => (
                    <li
                        key={entry.id}
                        className="flex min-h-11 items-center justify-between gap-2 border-b border-hud-rule last:border-b-0"
                    >
                        <span className="min-w-0 truncate">
                            {entry.name}
                            {entry.casterId !== characterId &&
                                ` · ${entry.casterName}`}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-hud-muted tabular-nums">
                            {entry.concentration && (
                                <span>{t('concentration')}</span>
                            )}
                            {t('left', { unit: left.unit, n: left.n })}
                            {canRemove && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    disabled={remove.isPending}
                                    onClick={() => remove.mutateOk(entry.id)}
                                >
                                    {t('remove')}
                                </Button>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </HudSection>
    );
}
