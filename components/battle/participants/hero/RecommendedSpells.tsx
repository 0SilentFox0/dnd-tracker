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
import { ROMAN_NUMERALS } from '@/lib/constants/spells';
import { useBattleSceneData, useBattleSceneIntents } from '@/lib/hooks/battle';
import { useSpellLabels } from '@/lib/hooks/spells';
import { byName } from '@/lib/utils/common/text';
import type { BookSpell } from '@/types/spells';

const MAX_RECOMMENDED = 5;

// native spells first, then stronger dice, then name: stable and explainable
const byStrength = (a: BookSpell, b: BookSpell) =>
    Number(b.executionMode === 'native') -
        Number(a.executionMode === 'native') ||
    (b.dice ?? 0) - (a.dice ?? 0) ||
    byName(a, b);

export function RecommendedSpells({
    spells,
    level,
    compact = false,
    actionLeft = true,
}: {
    spells: BookSpell[];
    level: number | null;
    compact?: boolean;
    actionLeft?: boolean;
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
        <div
            role="group"
            aria-label={t('recommended')}
            className="min-w-0 rounded-xl bg-gradient-to-t from-black/60 via-black/40 to-black/10 px-2 pt-1.5 pb-1"
        >
            <h3 className="hud-sc mb-1.5 text-xs tracking-[.06em] text-[#ecd78d] [text-shadow:0_1px_3px_#000,0_0_2px_#000]">
                {level === null
                    ? t('recommended')
                    : t('recommendedTitle', {
                          level: ROMAN_NUMERALS[level] ?? String(level),
                      })}
            </h3>
            <TooltipProvider>
                <div className="flex gap-1.5">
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
                                    className={`flex min-w-0 flex-1 flex-col items-center justify-start gap-0.5 rounded-xl px-1 py-1 text-[#e6dccb] [text-shadow:0_1px_3px_#000,0_0_2px_#000] focus-visible:ring-2 focus-visible:outline-none ${canCast ? '' : 'opacity-50'}`}
                                >
                                    <SpellIcon
                                        spell={s}
                                        size={compact ? 44 : 66}
                                        className={
                                            compact
                                                ? 'aspect-square size-11 shrink-0 object-cover'
                                                : 'aspect-square size-[66px] shrink-0 object-cover'
                                        }
                                        iconClassName={
                                            compact ? 'size-9' : 'size-14'
                                        }
                                    />
                                    <span className="line-clamp-2 w-full text-center text-xs leading-tight break-words">
                                        {s.name}
                                    </span>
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
        </div>
    );
}
