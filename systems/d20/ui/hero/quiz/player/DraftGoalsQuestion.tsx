'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { PlayerQuizView } from '@/systems/d20/hooks/hero';

type Draft = PlayerQuizView['draft'];

export function DraftGoalsQuestion({ form }: { form: Draft['form'] }) {
    const t = useTranslations('characters.draft');

    const tAny = useTranslator();

    const { values, set } = form;

    const goals = values.goals ?? [];

    return (
        <ul className="flex flex-col gap-2">
            {goals.map((g, i) => (
                <li
                    key={`${i}-${g.text}`}
                    className="flex items-start gap-2 rounded-lg border border-hud-rule px-3 py-2 text-sm"
                >
                    <span className="min-w-0 flex-1">
                        <span className="text-hud-muted">
                            {tAny(`characterProfile.goals.${g.kind}`)}:{' '}
                        </span>
                        {g.text}
                    </span>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={t('removeGoal')}
                        onClick={() =>
                            set(
                                'goals',
                                goals.filter((_, j) => j !== i)
                            )
                        }
                    >
                        ×
                    </Button>
                </li>
            ))}
        </ul>
    );
}
