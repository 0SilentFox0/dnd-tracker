'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { StoryGoal } from '@/lib/utils/characters/story';

export function StoryGoals({
    goals,
    onChange,
}: {
    goals: StoryGoal[];
    onChange(goals: StoryGoal[]): void;
}) {
    const t = useTranslations('characters.draft');

    const tKind = useTranslations('characterProfile.goals');

    if (!goals.length) return null;

    return (
        <ul className="quiz-goals">
            {goals.map((g, i) => (
                <li
                    key={`${i}-${g.text}`}
                    className="flex items-start gap-2 rounded-lg border border-hud-rule px-3 py-2 text-sm"
                >
                    <span className="min-w-0 flex-1">
                        <span className="text-hud-muted">
                            {tKind(g.kind)}:{' '}
                        </span>
                        {g.text}
                    </span>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={t('removeGoal')}
                        onClick={() => onChange(goals.filter((_, j) => j !== i))}
                    >
                        ×
                    </Button>
                </li>
            ))}
        </ul>
    );
}
