'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Flame, Heart, type LucideIcon, Target } from 'lucide-react';

import { useSpellFacts, useTranslator } from '@/lib/hooks/systems-kit';
import type { DescribedSpell } from '@/systems/d20/hooks/hero';

function useOutcomeText() {
    const t = useTranslations('characterQuiz.board');

    const tg = useTranslator('gameTerms');

    return ({ outcome }: DescribedSpell): string | null => {
        if (!outcome) return null;

        const { dice } = outcome;

        if (outcome.kind === 'heal') return `${dice} ${t('healing')}`;

        return outcome.type
            ? `${dice} ${tg(`damageTypes.${outcome.type}`)}`
            : dice;
    };
}

function Fact({
    icon: Icon,
    label,
    children,
}: {
    icon: LucideIcon;
    label: string;
    children: ReactNode;
}) {
    return (
        <span className="quiz-pick-fact">
            <Icon aria-hidden />
            <span className="sr-only">{`${label}: `}</span>
            <span>{children}</span>
        </span>
    );
}

/** Casting time, range and what the dice do, in one line of a row */
export function SpellFactLine({ spell }: { spell: DescribedSpell }) {
    const t = useTranslations('spells.card.stats');

    const { time, range } = useSpellFacts()(spell.card);

    const outcome = useOutcomeText()(spell);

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
            {outcome && (
                <Fact
                    icon={spell.outcome?.kind === 'heal' ? Heart : Flame}
                    label={t('damage')}
                >
                    {outcome}
                </Fact>
            )}
        </span>
    );
}

/** The whole head of a spell for the reader */
export function SpellFactTable({ spell }: { spell: DescribedSpell }) {
    const t = useTranslations('spells.card');

    const { card } = spell;

    const { time, range } = useSpellFacts()(card);

    const outcome = useOutcomeText()(spell);

    const tags = [
        card.school,
        card.concentration && t('concentration'),
        card.ritual && t('ritual'),
    ].filter(Boolean);

    const facts = [
        ['time', time],
        ['range', range],
        ['duration', card.duration],
        ['damage', outcome],
        [
            'components',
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
                    ([key, value]) =>
                        value && (
                            <div key={key}>
                                <dt>{t(`stats.${key}`)}</dt>
                                <dd>{value}</dd>
                            </div>
                        )
                )}
            </dl>
        </>
    );
}
