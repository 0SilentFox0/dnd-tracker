'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Flame, Heart, type LucideIcon, Target } from 'lucide-react';

import { useSpellFacts, useTranslator } from '@/lib/hooks/systems-kit';
import type { DescribedSpell } from '@/systems/d20/hooks/hero';

function useDamageText() {
    const tg = useTranslator('gameTerms');

    return ({ outcome }: DescribedSpell): string | null => {
        if (outcome?.kind !== 'damage') return null;

        const { dice, type } = outcome;

        return type ? `${dice} ${tg(`damageTypes.${type}`)}` : dice;
    };
}

const healingOf = ({ outcome }: DescribedSpell) =>
    outcome?.kind === 'heal' ? outcome.dice : null;

function Fact({
    icon: Icon,
    label,
    children,
}: {
    icon: LucideIcon;
    label?: string;
    children: ReactNode;
}) {
    return (
        <span className="quiz-pick-fact">
            <Icon aria-hidden />
            {label && <span className="sr-only">{`${label}: `}</span>}
            <span>{children}</span>
        </span>
    );
}

/** Casting time, range and what the dice do, in one line of a row */
export function SpellFactLine({ spell }: { spell: DescribedSpell }) {
    const t = useTranslations('spells.card.stats');

    const tb = useTranslations('characterQuiz.board');

    const { time, range } = useSpellFacts()(spell.card);

    const damage = useDamageText()(spell);

    const healing = healingOf(spell);

    return (
        <span className="quiz-pick-facts">
            {time && (
                <Fact icon={Clock} label={t('time')}>
                    {time}
                </Fact>
            )}
            {range && (
                <Fact icon={Target} label={t('range')}>
                    {range}
                </Fact>
            )}
            {damage && (
                <Fact icon={Flame} label={t('damage')}>
                    {damage}
                </Fact>
            )}
            {healing && (
                <Fact icon={Heart}>{`${healing} ${tb('healing')}`}</Fact>
            )}
        </span>
    );
}

/** The whole head of a spell for the reader */
export function SpellFactTable({ spell }: { spell: DescribedSpell }) {
    const t = useTranslations('spells.card');

    const tb = useTranslations('characterQuiz.board');

    const { card } = spell;

    const { time, range } = useSpellFacts()(card);

    const damage = useDamageText()(spell);

    const tags = [
        card.school,
        card.concentration && t('concentration'),
        card.ritual && t('ritual'),
    ].filter(Boolean);

    const facts = [
        [t('stats.time'), time],
        [t('stats.range'), range],
        [t('stats.duration'), card.duration],
        [t('stats.damage'), damage],
        [tb('healing'), healingOf(spell)],
        [
            t('stats.components'),
            [card.components, card.material && `(${card.material})`]
                .filter(Boolean)
                .join(' '),
        ],
    ] as const;

    return (
        <>
            {tags.length > 0 && (
                <p className="quiz-panel-note">{tags.join(' · ')}</p>
            )}
            <dl className="quiz-reader-facts">
                {facts.map(
                    ([label, value]) =>
                        value && (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        )
                )}
            </dl>
        </>
    );
}
