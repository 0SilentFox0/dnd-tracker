'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import {
    ChecklistIcon,
    MagicSwirlIcon,
    MuscleUpIcon,
    PowerLightningIcon,
    SpellBookIcon,
} from '@/components/hud/icons/battle/game';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { BoardCounter } from '@/components/quiz/board/BoardPanel';
import { CompassStarIcon } from '@/components/quiz/QuizIcons';
import { useTranslator } from '@/lib/hooks/systems-kit';
import type { QuizBoardView } from '@/systems/d20/hooks/hero';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';
import type { ChoiceKind } from '@/systems/d20/types/choices';

const KIND_ICON: Record<ChoiceKind, ComponentType<GameIconProps>> = {
    option: CompassStarIcon,
    feat: PowerLightningIcon,
    skill: ChecklistIcon,
    expertise: ChecklistIcon,
    abilityScore: MuscleUpIcon,
    spell: SpellBookIcon,
};

const iconOf = ({ step: { choice } }: BoardItem) =>
    choice.kind === 'spell' && choice.spells?.maxLevel === 0
        ? MagicSwirlIcon
        : KIND_ICON[choice.kind];

/** The choices of a hero by where they come from, each with what is already picked */
export function CategoryNav({
    board,
    active,
    onOpen,
}: {
    board: QuizBoardView;
    active: BoardItem;
    onOpen: (key: string) => void;
}) {
    const t = useTranslations('characterQuiz.board');

    const tg = useTranslator('gameTerms');

    const { choices, refs } = board;

    const nameOf = ({ step: { choice } }: BoardItem, id: string): string => {
        const option = choice.options?.find((o) => o.id === id)?.name;

        if (option) return option;

        if (choice.kind === 'skill' || choice.kind === 'expertise')
            return tg(`dndSkills.${id}`);

        if (choice.kind === 'abilityScore') return tg(`abilities.${id}.short`);

        return (refs.featsById[id] ?? refs.spellsById[id])?.name ?? '';
    };

    const summaryOf = (item: BoardItem) => {
        const counts = new Map<string, number>();

        for (const { id } of board.picksOf(item))
            counts.set(id, (counts.get(id) ?? 0) + 1);

        const sign = item.step.choice.kind === 'abilityScore';

        return [...counts]
            .map(([id, n]) => (sign ? `${nameOf(item, id)} +${n}` : nameOf(item, id)))
            .join(', ');
    };

    const groups = [...new Set(choices.map(({ step }) => step.path))].map(
        (path) => {
            const items = choices.filter((i) => i.step.path === path);

            const [{ step, within }] = items;

            const { owner, name } = step.source;

            const from = within ? 'backgroundFeat' : owner;

            return { path, items, title: t(`from.${from}`, { name }) };
        }
    );

    return (
        <nav className="quiz-board-main" aria-label={t('categories')}>
            {groups.map((g) => (
                <div key={g.path} className="quiz-cats">
                    <p className="quiz-preview-heading hud-sc">{g.title}</p>
                    {g.items.map((item) => {
                        const Icon = iconOf(item);

                        const summary = summaryOf(item);

                        return (
                            <HudButton
                                key={item.step.key}
                                className="quiz-cat"
                                data-invalid={
                                    !!board.errorOf(item) || undefined
                                }
                                aria-current={
                                    item === active ? 'true' : undefined
                                }
                                onClick={() => onOpen(item.step.key)}
                            >
                                <span className="quiz-cat-icon">
                                    <Icon aria-hidden />
                                </span>
                                <span className="quiz-cat-text">
                                    <span className="quiz-cat-title hud-sc">
                                        {item.step.choice.label}
                                    </span>
                                    <span className="quiz-cat-summary">
                                        {summary ||
                                            t('choose', {
                                                count: item.target,
                                            })}
                                    </span>
                                </span>
                                <BoardCounter
                                    picked={item.picked}
                                    target={item.target}
                                />
                            </HudButton>
                        );
                    })}
                </div>
            ))}
        </nav>
    );
}
