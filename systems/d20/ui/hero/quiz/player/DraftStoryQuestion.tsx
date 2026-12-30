'use client';

import { useTranslations } from 'next-intl';

import { HeroStoryBoard } from '@/components/quiz/story/HeroStoryBoard';
import { Button } from '@/components/ui/button';
import type { PlayerQuizView } from '@/systems/d20/hooks/hero';

export function DraftStoryQuestion({
    draft,
    story,
}: {
    draft: Pick<PlayerQuizView['draft'], 'form' | 'generate' | 'ai' | 'reveal'>;
    story: PlayerQuizView['story'];
}) {
    const t = useTranslations('characters.draft');

    const tq = useTranslations('characterQuiz');

    const { form, generate, ai, reveal } = draft;

    const { values } = form;

    const spinning =
        reveal.rolling &&
        !reveal.settled.has('background') &&
        'background' in reveal.display;

    return (
        <HeroStoryBoard
            story={story}
            fade={{ spinning, settled: reveal.settled.has('background') }}
        >
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={generate.backstory}
                >
                    {tq('player.generateBackstory')}
                </Button>
                {ai.available && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={
                            ai.isPending || !values.name || !values.race
                        }
                        onClick={ai.run}
                    >
                        {ai.isPending
                            ? t('aiBackstoryPending')
                            : t('aiBackstory')}
                    </Button>
                )}
            </div>
        </HeroStoryBoard>
    );
}
