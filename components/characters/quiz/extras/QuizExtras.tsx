'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { SlidersHorizontal } from 'lucide-react';

import type { QuizRenderers } from '../QuizQuestionList';

import { HudButton } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { CharacterQuizView } from '@/lib/hooks/characters';

interface QuizExtrasProps<V> {
    quiz: CharacterQuizView<V>;
    renderers: QuizRenderers;
    disabled?: boolean;
}

export function QuizExtras<V>({
    quiz,
    renderers,
    disabled,
}: QuizExtrasProps<V>) {
    const t = useTranslations('characterQuiz');

    const [open, setOpen] = useState(false);

    const extras = quiz.extras.filter((e) => renderers[e.question.id]);

    if (extras.length === 0) return null;

    const filled = extras.filter((e) => e.filled).length;

    return (
        <>
            <HudButton
                className="quiz-btn"
                disabled={disabled}
                onClick={() => setOpen(true)}
            >
                <SlidersHorizontal aria-hidden />
                {t('extras.open')}
                {filled > 0 && (
                    <span
                        className="quiz-badge"
                        aria-label={t('extras.filled', { count: filled })}
                    >
                        {filled}
                    </span>
                )}
            </HudButton>
            <ResponsiveDialog
                open={open}
                onOpenChange={setOpen}
                title={t('extras.open')}
                description={t('extras.hint')}
                size="lg"
                className="quiz-dialog"
                footer={
                    <HudButton
                        className="quiz-cta"
                        onClick={() => setOpen(false)}
                    >
                        {t('extras.done')}
                    </HudButton>
                }
            >
                <div className="quiz-extras">
                    {extras.map(({ question: { id } }) => (
                        <section key={id} data-extra={id}>
                            <h3 className="quiz-preview-heading">
                                {t(`q.${id}.title` as Parameters<typeof t>[0])}
                            </h3>
                            {renderers[id]({ invalid: false })}
                        </section>
                    ))}
                </div>
            </ResponsiveDialog>
        </>
    );
}
