'use client';

import { useTranslations } from 'next-intl';

import { pickerContextOf } from './board-context';
import { featsOf, kitWeapons, optionsOf, pickedIds } from './combat-tiles';
import { KitContents } from './KitParts';
import { MasteryList } from './MasteryParts';

import { MarkdownLite } from '@/components/common/entity/MarkdownLite';
import { CrossedSwordsIcon } from '@/components/hud/icons/battle/game';
import { BoardCounter, BoardPanel } from '@/components/quiz/board/BoardPanel';
import type { QuizBoardView, useQuizItemArt } from '@/systems/d20/hooks/hero';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';
import { ChoicePicker } from '@/systems/d20/ui/hero/choices/picker/ChoicePicker';
import type { FeatData } from '@/types/choices';

/** Choices a picked style brings */
function StyleChoices({
    board,
    item,
    feat,
}: {
    board: QuizBoardView;
    item: BoardItem;
    feat: FeatData;
}) {
    const picks = board.picksOf(item);

    const own = picks.find((p) => p.id === feat.id);

    return (
        own &&
        feat.choices.map((c) => (
            <ChoicePicker
                key={c.id}
                choice={c}
                value={own.picks?.[c.id] ?? []}
                onChange={(list) =>
                    board.pick(
                        item,
                        picks.map((p) =>
                            p.id === own.id
                                ? { ...p, picks: { ...p.picks, [c.id]: list } }
                                : p
                        )
                    )
                }
                ctx={{
                    ...pickerContextOf(board, item),
                    level: board.hero.level,
                    columns: [],
                }}
            />
        ))
    );
}

/** Every branch returns a `BoardPanel`: its live title must stay mounted to be announced */
export function QuizCombatPanel({
    board,
    item,
    hoveredId,
    art: { artOf, isMissing },
    onToggle,
}: {
    board: QuizBoardView;
    item: BoardItem;
    hoveredId?: string;
    art: ReturnType<typeof useQuizItemArt>;
    onToggle: (id: string) => void;
}) {
    const t = useTranslations('characterQuiz.board');

    const { label } = item.step.choice;

    const ids = pickedIds(board, item);

    const error = board.errorOf(item);

    if (item.kind === 'mastery')
        return (
            <BoardPanel
                title={label}
                counter={
                    <BoardCounter picked={item.picked} target={item.target} />
                }
                error={error}
            >
                <p className="quiz-panel-note">
                    {t('masteryHint', { count: item.target })}
                </p>
                <MasteryList
                    options={optionsOf(item)}
                    ids={ids}
                    full={ids.length >= item.target}
                    owned={kitWeapons(board)}
                    artOf={artOf}
                    onToggle={onToggle}
                />
            </BoardPanel>
        );

    const shownId = hoveredId ?? ids.at(-1);

    const option = optionsOf(item).find((o) => o.id === shownId);

    if (item.kind === 'kit' && option)
        return (
            <BoardPanel
                title={option.name}
                image={option.kit?.items
                    .map((i) => artOf(i.artifact)?.icon)
                    .find(Boolean)}
                error={error}
            >
                <KitContents
                    option={option}
                    artOf={artOf}
                    isMissing={isMissing}
                />
            </BoardPanel>
        );

    const feat = featsOf(board, item).find((f) => f.id === shownId);

    const shown = option ?? feat;

    if (!shown)
        return (
            <BoardPanel
                title={label}
                icon={<CrossedSwordsIcon />}
                error={error}
            >
                <p>{item.kind === 'kit' ? t('kitHint') : t('styleHint')}</p>
            </BoardPanel>
        );

    return (
        <BoardPanel
            title={shown.name}
            image={feat?.icon ?? undefined}
            error={error}
        >
            <MarkdownLite text={shown.description ?? ''} />
            {feat && <StyleChoices board={board} item={item} feat={feat} />}
        </BoardPanel>
    );
}
