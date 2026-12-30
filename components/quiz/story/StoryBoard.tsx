'use client';

import {
    type ComponentType,
    type ReactNode,
    useEffect,
    useEffectEvent,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import './story.css';
import { HudButton } from '@/components/hud';
import {
    HourglassIcon,
    MuscleUpIcon,
    PowerLightningIcon,
    SpellBookIcon,
} from '@/components/hud/icons/battle/game';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { BoardCounter, BoardPanel } from '@/components/quiz/board/BoardPanel';
import {
    CompassStarIcon,
    CrestIcon,
    HeroIcon,
} from '@/components/quiz/QuizIcons';
import { StoryQuestion } from '@/components/quiz/story/StoryQuestion';
import type { StoryQuizView } from '@/lib/hooks/characters';
import type { StoryBlockId } from '@/lib/utils/characters/story';

const BIOGRAPHY = 'biography';

type PartId = StoryBlockId | typeof BIOGRAPHY;

const ICONS: Record<PartId, ComponentType<GameIconProps>> = {
    origin: CrestIcon,
    turn: CompassStarIcon,
    people: HeroIcon,
    memory: HourglassIcon,
    self: PowerLightningIcon,
    appearance: MuscleUpIcon,
    biography: SpellBookIcon,
};

export type StoryBoardQuiz = Pick<
    StoryQuizView,
    'answers' | 'blocks' | 'set' | 'roll' | 'rollAll' | 'shown'
> & {
    /** The part on screen is left: the answers go into the biography */
    leave(): void;
};

interface StoryBoardProps {
    story: StoryBoardQuiz;
    /** The biography, shown on its part button */
    summary?: string;
    /** The panel of the biography part */
    children: ReactNode;
}

export function StoryBoard({ story, summary, children }: StoryBoardProps) {
    const t = useTranslations('heroStory');

    const { answers, blocks, rollAll, shown } = story;

    const [active, setActive] = useState<PartId>(blocks[0]?.id ?? BIOGRAPHY);

    const leave = useEffectEvent(() => story.leave());

    // another part opens or the step closes
    useEffect(() => () => leave(), [active]);

    // "roll the rest" pressed on the biography has to show up there
    useEffect(() => {
        if (active === BIOGRAPHY) leave();
    }, [active, answers]);

    const parts = blocks.map(({ id, questions }) => {
        const given = questions.map(shown).filter((a) => a.trim());

        return {
            id,
            questions,
            summary: given.join(' · '),
            counter: (
                <BoardCounter picked={given.length} target={questions.length} />
            ),
        };
    });

    const open = parts.find((p) => p.id === active);

    return (
        <div className="quiz-board quiz-story" data-board="choices">
            <nav className="quiz-board-main" aria-label={t('parts')}>
                <p className="quiz-panel-note">{t('hint')}</p>
                <div className="quiz-cats">
                    {parts.map((part) => (
                        <PartButton
                            key={part.id}
                            id={part.id}
                            title={t(`blocks.${part.id}`)}
                            summary={part.summary}
                            counter={part.counter}
                            current={part.id === active}
                            onOpen={setActive}
                        />
                    ))}
                    <PartButton
                        id={BIOGRAPHY}
                        title={t('biography')}
                        summary={summary}
                        current={active === BIOGRAPHY}
                        onOpen={setActive}
                    />
                </div>
                <HudButton className="quiz-btn" onClick={rollAll}>
                    <Dices aria-hidden />
                    {t('rollAll')}
                </HudButton>
            </nav>
            {open ? (
                <BoardPanel
                    key={open.id}
                    title={t(`blocks.${open.id}`)}
                    counter={open.counter}
                >
                    {open.questions.map((id) => (
                        <StoryQuestion
                            key={id}
                            id={id}
                            story={story}
                            short={open.id === 'appearance'}
                        />
                    ))}
                </BoardPanel>
            ) : (
                <BoardPanel key={BIOGRAPHY} title={t('biography')}>
                    {children}
                </BoardPanel>
            )}
        </div>
    );
}

interface PartButtonProps {
    id: PartId;
    title: string;
    summary?: string;
    counter?: ReactNode;
    current: boolean;
    onOpen: (id: PartId) => void;
}

function PartButton({
    id,
    title,
    summary,
    counter,
    current,
    onOpen,
}: PartButtonProps) {
    const Icon = ICONS[id];

    return (
        <HudButton
            className="quiz-cat"
            aria-current={current ? 'true' : undefined}
            onClick={() => onOpen(id)}
        >
            <span className="quiz-cat-icon">
                <Icon aria-hidden />
            </span>
            <span className="quiz-cat-text">
                <span className="quiz-cat-title hud-sc">{title}</span>
                {summary && <span className="quiz-cat-summary">{summary}</span>}
            </span>
            {counter}
        </HudButton>
    );
}
