'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import type { WfrpDraftFormState } from './types';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WFRP_DRAFT_GOALS_MAX } from '@/systems/wfrpcreation/rules/limits';

export function IdentityGoals({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.identity');

    const [goal, setGoal] = useState('');

    const { values, set } = form.identity;

    const goals = values.goals ?? [];

    const addGoal = () => {
        const text = goal.trim();

        if (!text || goals.length >= WFRP_DRAFT_GOALS_MAX) return;

        set({ goals: [...goals, { text, kind: 'personal' }] });
        setGoal('');
    };

    return (
        <section className="space-y-2">
            <h3 className="text-sm font-semibold">{t('goals')}</h3>
            {goals.length > 0 && (
                <ul className="grid gap-2">
                    {goals.map((g, i) => (
                        <li
                            key={`${i}-${g.text}`}
                            className="flex min-h-11 items-center gap-2 rounded-lg border border-hud-line px-3 py-1 text-sm"
                        >
                            <span className="min-w-0 flex-1">{g.text}</span>
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label={t('removeGoal')}
                                onClick={() =>
                                    set({
                                        goals: goals.filter((_, j) => j !== i),
                                    })
                                }
                            >
                                ×
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="flex gap-2">
                <Input
                    aria-label={t('goalPlaceholder')}
                    className="min-h-11"
                    maxLength={500}
                    value={goal}
                    placeholder={t('goalPlaceholder')}
                    onChange={(e) => setGoal(e.target.value)}
                    onBlur={addGoal}
                    onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;

                        e.preventDefault();
                        addGoal();
                    }}
                />
                <Button
                    type="button"
                    variant="outline"
                    onClick={addGoal}
                    disabled={
                        !goal.trim() || goals.length >= WFRP_DRAFT_GOALS_MAX
                    }
                >
                    {t('addGoal')}
                </Button>
            </div>
        </section>
    );
}
