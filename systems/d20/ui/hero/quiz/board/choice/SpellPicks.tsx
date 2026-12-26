'use client';

import { useTranslations } from 'next-intl';

import type { ChoiceViewProps } from './choice-view';
import { PickBoard } from './PickBoard';
import { SpellFactLine, SpellFactTable } from './SpellFacts';

import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { HudButton } from '@/components/hud';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { useSpellPicks } from '@/systems/d20/hooks/hero';
import {
    type SpellPool,
    spellPool,
} from '@/systems/d20/rules/choices/options/pick-rows';

function LevelTabs({
    levels,
    current,
    pickedAt,
    onOpen,
}: {
    levels: number[];
    current: number;
    pickedAt: (level: number) => number;
    onOpen: (level: number) => void;
}) {
    const t = useTranslations('characterQuiz.board');

    const tg = useTranslator('gameTerms');

    return (
        <div
            role="group"
            aria-label={t('spellLevel')}
            className="quiz-pick-levels"
        >
            <span aria-hidden>{t('spellLevel')}</span>
            {levels.map((level) => (
                <HudButton
                    key={level}
                    className="quiz-pick-level"
                    aria-pressed={level === current}
                    aria-label={tg(`spellLevels.${level}`)}
                    onClick={() => onOpen(level)}
                >
                    {level === 0 ? tg('spellLevels.0') : level}
                    {pickedAt(level) > 0 && (
                        <span className="quiz-badge">{pickedAt(level)}</span>
                    )}
                </HudButton>
            ))}
        </div>
    );
}

function SpellBoard({
    campaignId,
    pool,
    choice,
    value,
    target,
    ctx,
    onToggle,
}: ChoiceViewProps & { campaignId: string; pool: SpellPool }) {
    const t = useTranslations('characterQuiz.board');

    const tc = useTranslations('common.states');

    const { levels, level, setLevel, spells, textOf, isLoading, retry } =
        useSpellPicks(campaignId, pool);

    const ids = value.map((p) => p.id);

    return (
        <>
            {levels.length > 1 && (
                <LevelTabs
                    levels={levels}
                    current={level}
                    pickedAt={(at) =>
                        ctx.spells.filter(
                            (s) => s.level === at && ids.includes(s.id)
                        ).length
                    }
                    onOpen={setLevel}
                />
            )}
            {isLoading && (
                <p role="status" className="quiz-panel-note">
                    {t('spellsLoading')}
                </p>
            )}
            {retry && (
                <p role="alert" className="text-hud-danger">
                    {t('spellsFailed')}{' '}
                    <HudButton className="underline" onClick={retry}>
                        {tc('retry')}
                    </HudButton>
                </p>
            )}
            <PickBoard
                key={level}
                scrolls
                label={choice.label}
                picked={{ ids, target }}
                onToggle={onToggle}
                rows={spells.map(({ id, name, icon }) => {
                    const spell = textOf(id);

                    return {
                        id,
                        name,
                        icon: icon ?? null,
                        facts: spell && <SpellFactLine spell={spell} />,
                        lead: spell?.card.lead ?? undefined,
                        more: true,
                    };
                })}
                read={(id) => {
                    const spell = textOf(id);

                    return (
                        spell && (
                            <>
                                <SpellFactTable spell={spell} />
                                <MarkdownLite
                                    inline
                                    className="space-y-2"
                                    text={spell.text}
                                />
                            </>
                        )
                    );
                }}
            />
        </>
    );
}

export function SpellPicks(props: ChoiceViewProps & { campaignId: string }) {
    const t = useTranslations('choices.picker');

    const pool = spellPool(props.choice, props.ctx);

    if (!pool) return null;

    if (pool.spells.length === 0)
        return (
            <p className="quiz-panel-note">
                {t('noSpells', { lists: pool.lists.join(', ') || '—' })}
            </p>
        );

    return <SpellBoard {...props} pool={pool} />;
}
