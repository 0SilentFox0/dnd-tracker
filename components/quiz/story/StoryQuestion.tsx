'use client';

import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import type { StoryBoardQuiz } from '@/components/quiz/story/StoryBoard';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { StoryQuestionId } from '@/lib/utils/characters/story';

export function StoryQuestion({
    id,
    story,
    short,
}: {
    id: StoryQuestionId;
    story: Pick<StoryBoardQuiz, 'set' | 'roll' | 'shown'>;
    /** a word or a number is enough for an answer */
    short: boolean;
}) {
    const t = useTranslations('heroStory');

    const label = t(`questions.${id}`);

    const fieldId = `quiz-story-${id}`;

    return (
        <div className="quiz-answer" data-short={short || undefined}>
            <Label htmlFor={fieldId}>{label}</Label>
            <div>
                <Textarea
                    id={fieldId}
                    rows={2}
                    maxLength={500}
                    value={story.shown(id)}
                    placeholder={t('placeholder')}
                    onChange={(e) => story.set(id, e.target.value)}
                />
                <HudIconButton
                    size="md"
                    className="quiz-die"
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
