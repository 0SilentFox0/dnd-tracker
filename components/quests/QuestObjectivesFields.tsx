'use client';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SwitchField } from '@/components/ui/switch-field';
import type { QuestObjectiveInput } from '@/lib/utils/quests/quest-input';

const MAX_OBJECTIVES = 100;

export function QuestObjectivesFields({
    objectives,
    onChange,
}: {
    objectives: QuestObjectiveInput[];
    onChange: (objectives: QuestObjectiveInput[]) => void;
}) {
    const t = useTranslations('quests');

    const patch = (index: number, change: Partial<QuestObjectiveInput>) =>
        onChange(
            objectives.map((o, i) => (i === index ? { ...o, ...change } : o))
        );

    return (
        <>
            <h3 className="hud-sc text-hud-ink">{t('objectives')}</h3>
            {objectives.map((o, index) => (
                <div
                    key={index}
                    className="space-y-2 rounded-sm border border-hud-line p-3"
                >
                    <Input
                        aria-label={`${t('objective')} ${index + 1}`}
                        required
                        maxLength={500}
                        value={o.title}
                        onChange={(e) =>
                            patch(index, { title: e.target.value })
                        }
                    />
                    <div className="flex flex-wrap gap-3">
                        <SwitchField
                            id={`objective-visible-${index}`}
                            label={t('visible')}
                            checked={o.visible}
                            onCheckedChange={(visible) =>
                                patch(index, { visible })
                            }
                        />
                        <SwitchField
                            id={`objective-done-${index}`}
                            label={t('done')}
                            checked={o.completed}
                            onCheckedChange={(completed) =>
                                patch(index, {
                                    completed,
                                    failed: completed ? false : o.failed,
                                })
                            }
                        />
                        <SwitchField
                            id={`objective-failed-${index}`}
                            label={t('failed')}
                            checked={o.failed}
                            onCheckedChange={(failed) =>
                                patch(index, {
                                    failed,
                                    completed: failed ? false : o.completed,
                                })
                            }
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                                onChange(
                                    objectives.filter((_, i) => i !== index)
                                )
                            }
                        >
                            {t('remove')}
                        </Button>
                    </div>
                </div>
            ))}
            <Button
                type="button"
                variant="outline"
                disabled={objectives.length >= MAX_OBJECTIVES}
                onClick={() =>
                    onChange([
                        ...objectives,
                        {
                            title: '',
                            visible: false,
                            completed: false,
                            failed: false,
                        },
                    ])
                }
            >
                {t('addObjective')}
            </Button>
        </>
    );
}
