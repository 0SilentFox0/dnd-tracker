'use client';

import type { ComponentType } from 'react';
import { useTranslations } from 'next-intl';

import { ChoiceFields } from './choice/ChoiceFields';
import { useOpenCategory } from './choice/useOpenCategory';
import { pickerContextOf } from './board-context';

import { LoadingState } from '@/components/common/states';
import { HudButton } from '@/components/hud';
import {
    ChecklistIcon,
    MagicSwirlIcon,
    MuscleUpIcon,
    PowerLightningIcon,
    SpellBookIcon,
} from '@/components/hud/icons/battle/game';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { BoardCounter, BoardPanel } from '@/components/quiz/board/BoardPanel';
import { CompassStarIcon, DieIcon } from '@/components/quiz/QuizIcons';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { QuizBoardView } from '@/systems/d20/hooks/hero';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';
import type { ChoiceKind } from '@/types/choices';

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

export function QuizChoiceBoard({
    campaignId,
    board,
}: {
    campaignId: string;
    board: QuizBoardView;
}) {
    const t = useTranslations('characterQuiz.board');

    const tg = useTranslator('gameTerms');

    const { choices, refs } = board;

    const { activeKey, open, openFocused, boardRef, panelRef } =
        useOpenCategory();

    if (!board.ready) return <LoadingState count={3} label={t('loading')} />;

    if (choices.length === 0)
        return (
            <BoardEmpty
                icon={DieIcon}
                title={t('noChoices.title')}
                text={t('noChoices.text')}
            />
        );

    const active =
        choices.find((i) => i.step.key === activeKey) ??
        choices.find((i) => board.errorOf(i)) ??
        choices[0];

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
        <div ref={boardRef} className="quiz-board" data-board="choices">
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
                                    onClick={() => open(item.step.key)}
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
            <BoardPanel
                ref={panelRef}
                title={active.step.choice.label}
                counter={
                    <BoardCounter
                        picked={active.picked}
                        target={active.target}
                    />
                }
                error={board.errorOf(active)}
            >
                <ChoiceFields
                    key={active.step.key}
                    campaignId={campaignId}
                    choice={active.step.choice}
                    value={board.picksOf(active)}
                    onChange={(list) => board.pick(active, list)}
                    ctx={pickerContextOf(board, active)}
                    next={choices
                        .filter((i) => i.within?.item.step.key === active.step.key)
                        .map(({ step, picked, target }) => ({
                            key: step.key,
                            label: step.choice.label,
                            done: picked >= target,
                            open: () => openFocused(step.key),
                        }))}
                />
            </BoardPanel>
        </div>
    );
}
