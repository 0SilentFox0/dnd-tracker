'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { PlayerQuizView } from '@/systems/d20/hooks/hero';

type Draft = PlayerQuizView['draft'];

export function DraftBiographyQuestion({
    draft,
}: {
    draft: Pick<Draft, 'form' | 'generate' | 'ai' | 'reveal'>;
}) {
    const t = useTranslations('characters.draft');

    const tq = useTranslations('characterQuiz');

    const { form, generate, ai, reveal } = draft;

    const { values, set } = form;

    const spinning =
        reveal.rolling &&
        !reveal.settled.has('background') &&
        'background' in reveal.display;

    return (
        <div data-slot="biography" className="flex flex-col gap-2">
            <div
                data-slot="biography-text"
                data-settled={reveal.settled.has('background')}
                className="hud-roll-fade"
                style={spinning ? { opacity: 0 } : undefined}
            >
                <Textarea
                    aria-label={t('biography')}
                    rows={5}
                    maxLength={4000}
                    value={values.background ?? ''}
                    onChange={(e) => set('background', e.target.value)}
                    placeholder={t('biographyPlaceholder')}
                />
            </div>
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
        </div>
    );
}
