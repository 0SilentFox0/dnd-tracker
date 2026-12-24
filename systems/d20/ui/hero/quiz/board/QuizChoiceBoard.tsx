'use client';

import { useTranslations } from 'next-intl';

import { CategoryNav } from './choice/CategoryNav';
import { ChoiceFields } from './choice/ChoiceFields';
import { useOpenCategory } from './choice/useOpenCategory';
import { pickerContextOf } from './board-context';

import { LoadingState } from '@/components/common/states';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { BoardCounter, BoardPanel } from '@/components/quiz/board/BoardPanel';
import { DieIcon } from '@/components/quiz/QuizIcons';
import type { QuizBoardView } from '@/systems/d20/hooks/hero';

export function QuizChoiceBoard({
    campaignId,
    board,
}: {
    campaignId: string;
    board: QuizBoardView;
}) {
    const t = useTranslations('characterQuiz.board');

    const { choices } = board;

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

    return (
        <div ref={boardRef} className="quiz-board" data-board="choices">
            <CategoryNav board={board} active={active} onOpen={open} />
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
