'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { pickerContextOf } from './board-context';
import { KitCollage, KitContents } from './KitParts';
import { MasteryList, MasterySlots } from './MasteryParts';

import { ChoicePicker } from '@/systems/d20/ui/hero/choices/picker/ChoicePicker';
import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { LoadingState } from '@/components/common/states';
import { CrossedSwordsIcon } from '@/components/hud/icons/battle/game';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { BoardCounter, BoardPanel } from '@/components/quiz/board/BoardPanel';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import { type Tile, TileQuestion } from '@/components/quiz/TileQuestion';
import { type QuizBoardView, useQuizItemArt } from '@/systems/d20/hooks/hero';
import { slugTail } from '@/lib/utils/items/kit-label';
import {
    isUnmet,
    requirementsOf,
} from '@/lib/utils/characters/choices/requirements';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';
import type { FeatData } from '@/types/choices';

const MIN_COLUMNS = 4;

const MAX_COLUMNS = 6;

const columnsFor = (count: number) =>
    count > 2 * MIN_COLUMNS
        ? MAX_COLUMNS
        : Math.max(MIN_COLUMNS, Math.ceil(count / 2));

export function QuizCombatBoard({
    campaignId,
    board,
}: {
    campaignId: string;
    board: QuizBoardView;
}) {
    const t = useTranslations('characterQuiz.board');

    const { combat, refs, hero } = board;

    const { artOf, isMissing } = useQuizItemArt(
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

    const idsOf = (item: BoardItem) => board.picksOf(item).map((p) => p.id);

    const optionsOf = ({ step }: BoardItem) => step.choice.options ?? [];

    const feats = (item: BoardItem): FeatData[] =>
        refs.feats.filter((f) => item.step.choice.featTypes?.includes(f.type));

    const styleTiles = (item: BoardItem): Tile[] => {
        const { featCounts } = pickerContextOf(board, item);

        const taken = (f: FeatData) =>
            !f.repeatable && (featCounts?.get(f.id) ?? 0) > 0;

        return [
            ...optionsOf(item).map((o) => ({ id: o.id, label: o.name })),
            ...feats(item).map((f) => ({
                id: f.id,
                label: f.name,
                image: f.icon ?? undefined,
                disabled:
                    !idsOf(item).includes(f.id) &&
                    (taken(f) ||
                        requirementsOf(f, {
                            totalLevel: hero.level,
                            level: hero.level,
                            scores: hero.scores,
                        }).some(isUnmet)),
            })),
        ];
    };

    const kitTiles = (item: BoardItem): Tile[] =>
        optionsOf(item).map((o) => ({
            id: o.id,
            label: o.name,
            art: <KitCollage option={o} artOf={artOf} />,
        }));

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

    const kitItem = combat.find((i) => i.kind === 'kit');

    const kit =
        kitItem &&
        optionsOf(kitItem).find((o) => idsOf(kitItem).includes(o.id))?.kit;

    const owned = new Set(
        (kit?.items ?? []).map(({ artifact }) => slugTail(artifact))
    );

    const panel = (item: BoardItem) => {
        const { choice } = item.step;

        const ids = idsOf(item);

        const error = board.errorOf(item);

        const counter = (
            <BoardCounter picked={item.picked} target={item.target} />
        );

        if (item.kind === 'mastery')
            return (
                <BoardPanel
                    title={choice.label}
                    counter={counter}
                    error={error}
                >
                    <p className="quiz-panel-note">
                        {t('masteryHint', { count: item.target })}
                    </p>
                    <MasteryList
                        options={optionsOf(item)}
                        ids={ids}
                        full={ids.length >= item.target}
                        owned={owned}
                        artOf={artOf}
                        onToggle={(id) => toggle(item, id)}
                    />
                </BoardPanel>
            );

        const shownId =
            hovered?.key === item.step.key ? hovered.id : ids.at(-1);

        const option = optionsOf(item).find((o) => o.id === shownId);

        if (item.kind === 'kit' && option) {
            const lead = option.kit?.items
                .map((i) => artOf(i.artifact)?.icon)
                .find(Boolean);

            return (
                <BoardPanel title={option.name} image={lead} error={error}>
                    <KitContents
                        option={option}
                        artOf={artOf}
                        isMissing={isMissing}
                    />
                </BoardPanel>
            );
        }

        const feat = feats(item).find((f) => f.id === shownId);

        const shown = option ?? feat;

        if (!shown)
            return (
                <BoardPanel
                    title={choice.label}
                    icon={<CrossedSwordsIcon />}
                    error={error}
                >
                    <p>{item.kind === 'kit' ? t('kitHint') : t('styleHint')}</p>
                </BoardPanel>
            );

        const picks = board.picksOf(item);

        const nested = picks.find((p) => p.id === feat?.id);

        return (
            <BoardPanel
                title={shown.name}
                image={feat?.icon ?? undefined}
                error={error}
            >
                <MarkdownLite text={shown.description ?? ''} />
                {nested &&
                    feat?.choices.map((c) => (
                        <ChoicePicker
                            key={c.id}
                            choice={c}
                            value={nested.picks?.[c.id] ?? []}
                            onChange={(list) =>
                                board.pick(
                                    item,
                                    picks.map((p) =>
                                        p.id === nested.id
                                            ? {
                                                  ...p,
                                                  picks: {
                                                      ...p.picks,
                                                      [c.id]: list,
                                                  },
                                              }
                                            : p
                                    )
                                )
                            }
                            ctx={{
                                ...pickerContextOf(board, item),
                                level: hero.level,
                                columns: [],
                            }}
                        />
                    ))}
            </BoardPanel>
        );
    };

    return (
        <div className="quiz-board" data-board="combat">
            <div className="quiz-board-main">
                {combat.map((item, i) => {
                    const { key, choice } = item.step;

                    const tiles =
                        item.kind === 'kit' ? kitTiles(item) : styleTiles(item);

                    return (
                        <BoardSection
                            key={key}
                            index={i + 1}
                            title={choice.label}
                            invalid={!!board.errorOf(item)}
                            note={
                                item.kind === 'kit' ? (
                                    t('optional')
                                ) : (
                                    <BoardCounter
                                        picked={item.picked}
                                        target={item.target}
                                    />
                                )
                            }
                        >
                            {item.kind === 'mastery' ? (
                                <MasterySlots
                                    target={item.target}
                                    picked={optionsOf(item).filter((o) =>
                                        idsOf(item).includes(o.id)
                                    )}
                                    artOf={artOf}
                                    open={current === item}
                                    onOpen={() => setActiveKey(key)}
                                />
                            ) : (
                                <TileQuestion
                                    tiles={tiles}
                                    value={idsOf(item)[0] ?? null}
                                    onPick={(id) => toggle(item, id)}
                                    columns={
                                        item.kind === 'kit'
                                            ? Math.max(3, tiles.length)
                                            : columnsFor(tiles.length)
                                    }
                                    onPreview={(id) =>
                                        setHovered(id ? { key, id } : null)
                                    }
                                    labels={{
                                        group: choice.label,
                                        empty: t('noOptions'),
                                    }}
                                />
                            )}
                        </BoardSection>
                    );
                })}
            </div>
            {panel(current)}
        </div>
    );
}
