'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { classLevels, pathSummary } from '@/systems/d20/rules/classes/path';
import type { ClassProgression } from '@/systems/d20/rules/classes/types';

interface ClassesHeaderProps {
    progressions: readonly ClassProgression[];
    maxLevel: number;
    onAddClass?: () => void;
}

export function ClassesHeader({
    progressions,
    maxLevel,
    onAddClass,
}: ClassesHeaderProps) {
    const t = useTranslations('characterProfile.path');

    const levels = classLevels(progressions);

    const total = levels.reduce((sum, c) => sum + c.level, 0);

    const open = progressions.reduce((sum, p) => sum + pathSummary(p).open, 0);

    return (
        <header className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="hud-title flex flex-wrap items-center gap-3 text-xl text-hud-ink">
                {t('classesSummary', {
                    level: total,
                    split: levels
                        .map((c) => `${c.className} ${c.level}`)
                        .join(' / '),
                })}
                {open > 0 ? (
                    <HudPill tone="accent">
                        {t('openPicks', { count: open })}
                    </HudPill>
                ) : null}
            </span>
            {onAddClass && total < maxLevel ? (
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onAddClass}
                >
                    {t('addClass')}
                </Button>
            ) : null}
        </header>
    );
}
