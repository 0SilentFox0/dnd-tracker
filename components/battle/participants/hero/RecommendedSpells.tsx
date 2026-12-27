'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { SpellIcon } from '@/components/spells/SpellIcon';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { ROMAN_NUMERALS } from '@/lib/constants/spells/spells';
import { useBattleSceneData, useBattleSceneIntents } from '@/lib/hooks/battle';
import { useSpellLabels } from '@/lib/hooks/spells';
import { cn } from '@/lib/utils';
import { fitLabelSize } from '@/lib/utils/battle/hud/fit-label';
import { byName } from '@/lib/utils/common/format/text';
import type { BookSpell } from '@/types/content/spells';

const MAX_RECOMMENDED = 4;

const NAME_FIT = { maxPx: 12, minPx: 7, boxPx: 106 };

// native spells first, then stronger dice, then name: stable and explainable
const byStrength = (a: BookSpell, b: BookSpell) =>
    Number(b.executionMode === 'native') -
        Number(a.executionMode === 'native') ||
    (b.dice ?? 0) - (a.dice ?? 0) ||
    byName(a, b);

export function RecommendedSpells({
    spells,
    level,
    actionLeft = true,
    counterOf,
}: {
    spells: BookSpell[];
    level: number | null;
    actionLeft?: boolean;
    /** Uses left, for a payment counted per spell */
    counterOf?: (spell: BookSpell) => string | undefined;
}) {
    const t = useTranslations('battle.hero.slots');

    const { turn } = useBattleSceneData();

    const { intents } = useBattleSceneIntents();

    const labels = useSpellLabels();

    const canCast = turn.isMyTurn && actionLeft;

    const list = useMemo(
        () =>
            spells
                .filter((s) => level === null || s.level === level)
                .sort(byStrength)
                .slice(0, MAX_RECOMMENDED),
        [spells, level]
    );

    if (list.length === 0) return null;

    return (
        <TooltipProvider>
            <div
                role="group"
                aria-label={t('recommended')}
                className="hud-ribbon-cards"
            >
                {list.map((s) => (
                    <Tooltip key={s.id}>
                        <TooltipTrigger asChild>
                            <HudButton
                                type="button"
                                aria-disabled={!canCast}
                                onClick={() =>
                                    canCast &&
                                    intents.requestSpellBook({
                                        level: level ?? s.level,
                                        spellId: s.id,
                                    })
                                }
                                className={cn(
                                    'hud-spell-card focus-visible:outline-2 focus-visible:outline-offset-2',
                                    !canCast && 'opacity-50'
                                )}
                            >
                                <span aria-hidden className="hud-spell-rn hud-sc">
                                    {ROMAN_NUMERALS[s.level] ?? s.level}
                                </span>
                                <span className="hud-spell-art">
                                    <SpellIcon
                                        spell={s}
                                        size={80}
                                        className="aspect-square object-cover"
                                        iconClassName="size-14"
                                    />
                                </span>
                                <span
                                    className="hud-spell-name hud-sc"
                                    style={
                                        {
                                            '--fit': `${fitLabelSize(s.name, NAME_FIT)}px`,
                                        } as React.CSSProperties
                                    }
                                >
                                    {s.name}
                                </span>
                                {counterOf?.(s) && (
                                    <span className="absolute top-1 right-1 rounded-sm bg-black/70 px-1 text-xs">
                                        {counterOf(s)}
                                    </span>
                                )}
                            </HudButton>
                        </TooltipTrigger>
                            <TooltipContent
                                side="top"
                                className="max-w-64 space-y-1 text-left"
                            >
                                <div className="hud-sc font-bold">{s.name}</div>
                                <div className="text-xs text-[var(--hud-muted)]">
                                    {[
                                        s.targeting &&
                                            labels.targeting(s.targeting),
                                        s.resolution &&
                                            labels.resolution(s.resolution),
                                        s.dice
                                            ? `${s.dice}d${s.dieSides ?? 6}`
                                            : null,
                                        s.cost && labels.cost(s.cost),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </div>
                                <div className="text-xs text-hud-accent-fg">
                                    {t('recommendedHint')}
                                </div>
                                {s.description && (
                                    <p className="line-clamp-6 text-xs">
                                        {s.description}
                                    </p>
                                )}
                            </TooltipContent>
                        </Tooltip>
                ))}
            </div>
        </TooltipProvider>
    );
}
