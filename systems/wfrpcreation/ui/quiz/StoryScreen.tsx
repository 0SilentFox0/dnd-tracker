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

import type { WfrpDraftFormState } from '../types';
import { BiographyFields } from './identity-fields';

import './wfrp-quiz.css';
import { HudButton, HudIconButton } from '@/components/hud';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type {
    StoryBlockId,
    StoryQuestionId,
} from '@/systems/wfrp/rules/creation/story/types';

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

export function StoryScreen({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpStory');

    const { answers, blocks, rollAll } = form.story;

    const [active, setActive] = useState<PartId>(blocks[0]?.id ?? BIOGRAPHY);

    const leave = useEffectEvent(() => form.story.leave());

    // another part opens or the step closes
    useEffect(() => () => leave(), [active]);

    // "roll the rest" pressed on the biography has to show up there
    useEffect(() => {
        if (active === BIOGRAPHY) leave();
    }, [active, answers]);

    const answerOf = (id: StoryQuestionId) =>
        String(form.shown(`story-${id}`, answers[id] ?? ''));

    const parts = blocks.map(({ id, questions }) => {
        const given = questions.map(answerOf).filter((a) => a.trim());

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
        <div className="quiz-board wfrp-story" data-board="choices">
            <nav className="quiz-board-main" aria-label={t('parts')}>
                <p className="quiz-panel-note">{t('hint')}</p>
                <div className="quiz-cats">
                    {parts.map(({ id, summary, counter }) => (
                        <PartButton
                            key={id}
                            id={id}
                            title={t(`blocks.${id}`)}
                            summary={summary}
                            counter={counter}
                            current={id === active}
                            onOpen={setActive}
                        />
                    ))}
                    <PartButton
                        id={BIOGRAPHY}
                        title={t('biography')}
                        summary={form.identity.values.background}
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
                            value={answerOf(id)}
                            story={form.story}
                            short={open.id === 'appearance'}
                        />
                    ))}
                </BoardPanel>
            ) : (
                <BoardPanel key={BIOGRAPHY} title={t('biography')}>
                    <BiographyFields form={form} />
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

function StoryQuestion({
    id,
    value,
    story,
    short,
}: {
    id: StoryQuestionId;
    value: string;
    story: WfrpDraftFormState['story'];
    /** a word or a number is enough for an answer */
    short: boolean;
}) {
    const t = useTranslations('wfrpStory');

    const label = t(`questions.${id}`);

    const fieldId = `wfrp-story-${id}`;

    return (
        <div className="wfrp-answer" data-short={short || undefined}>
            <Label htmlFor={fieldId}>{label}</Label>
            <div>
                <Textarea
                    id={fieldId}
                    rows={2}
                    maxLength={500}
                    value={value}
                    placeholder={t('placeholder')}
                    onChange={(e) => story.set(id, e.target.value)}
                />
                <HudIconButton
                    size="md"
                    className="wfrp-die"
                    title={t('roll')}
                    aria-label={`${t('roll')} ${label}`}
                    onClick={() => story.roll(id)}
                >
                    <Dices aria-hidden />
                </HudIconButton>
            </div>
        </div>
    );
}
