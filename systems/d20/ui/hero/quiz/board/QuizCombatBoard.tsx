'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { columnsFor, optionsOf, pickedIds, styleTiles } from './combat-tiles';
import { KitCollage } from './KitParts';
import { MasterySlots } from './MasteryParts';
import { QuizCombatPanel } from './QuizCombatPanel';

import { LoadingState } from '@/components/common/states';
import { CrossedSwordsIcon } from '@/components/hud/icons/battle/game';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { BoardCounter } from '@/components/quiz/board/BoardPanel';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import { TileQuestion } from '@/components/quiz/TileQuestion';
import {
    type QuizBoardView,
    type QuizItemArt,
    useQuizItemArt,
} from '@/systems/d20/hooks/hero';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';

function CombatSection({
    board,
    item,
    artOf,
    open,
    actions,
}: {
    board: QuizBoardView;
    item: BoardItem;
    artOf: (slug: string) => QuizItemArt | undefined;
    open: boolean;
    actions: {
        onOpen: () => void;
        onToggle: (id: string) => void;
        onPreview: (id: string | null) => void;
    };
}) {
    const t = useTranslations('characterQuiz.board');

    const { label } = item.step.choice;

    const isKit = item.kind === 'kit';

    const ids = pickedIds(board, item);

    const tiles = isKit
        ? optionsOf(item).map((o) => ({
              id: o.id,
              label: o.name,
              art: <KitCollage option={o} artOf={artOf} />,
          }))
        : styleTiles(board, item);

    return (
        <BoardSection
            index={board.combat.indexOf(item) + 1}
            title={label}
            invalid={!!board.errorOf(item)}
            note={
                isKit ? (
                    t('optional')
                ) : (
                    <BoardCounter picked={item.picked} target={item.target} />
                )
            }
        >
            {item.kind === 'mastery' ? (
                <MasterySlots
                    target={item.target}
                    picked={optionsOf(item).filter((o) => ids.includes(o.id))}
                    artOf={artOf}
                    open={open}
                    onOpen={actions.onOpen}
                />
            ) : (
                <TileQuestion
                    tiles={tiles}
                    value={ids[0] ?? null}
                    onPick={actions.onToggle}
                    columns={
                        isKit
                            ? Math.max(3, tiles.length)
                            : columnsFor(tiles.length)
                    }
                    onPreview={actions.onPreview}
                    labels={{ group: label, empty: t('noOptions') }}
                />
            )}
        </BoardSection>
    );
}

export function QuizCombatBoard({
    campaignId,
    board,
}: {
    campaignId: string;
    board: QuizBoardView;
}) {
    const t = useTranslations('characterQuiz.board');

    const { combat } = board;

    const art = useQuizItemArt(
        campaignId,
        combat.some((i) => i.kind !== 'style')
    );

    const [activeKey, setActiveKey] = useState<string | null>(null);

    const [hovered, setHovered] = useState<{ key: string; id: string } | null>(
        null
    );

    if (!board.ready) return <LoadingState count={3} label={t('loading')} />;

    if (combat.length === 0)
        return (
            <BoardEmpty
                icon={CrossedSwordsIcon}
                title={t('noCombat.title')}
                text={t('noCombat.text')}
            />
        );

    const current =
        combat.find((i) => i.step.key === (hovered?.key ?? activeKey)) ??
        combat.find((i) => board.errorOf(i)) ??
        combat.find((i) => i.picked > 0) ??
        combat[0];

    const toggle = (item: BoardItem, id: string) => {
        const picks = board.picksOf(item);

        setActiveKey(item.step.key);

        if (picks.some((p) => p.id === id))
            return board.pick(
                item,
                picks.filter((p) => p.id !== id)
            );

        if (item.target === 1) return board.pick(item, [{ id }]);

        if (picks.length < item.target) board.pick(item, [...picks, { id }]);
    };

    return (
        <div className="quiz-board" data-board="combat">
            <div className="quiz-board-main">
                {combat.map((item) => {
                    const { key } = item.step;

                    return (
                        <CombatSection
                            key={key}
                            board={board}
                            item={item}
                            artOf={art.artOf}
                            open={current === item}
                            actions={{
                                onOpen: () => setActiveKey(key),
                                onToggle: (id) => toggle(item, id),
                                onPreview: (id) =>
                                    setHovered(id ? { key, id } : null),
                            }}
                        />
                    );
                })}
            </div>
            <QuizCombatPanel
                board={board}
                item={current}
                hoveredId={
                    hovered?.key === current.step.key ? hovered.id : undefined
                }
                art={art}
                onToggle={(id) => toggle(current, id)}
            />
        </div>
    );
}
