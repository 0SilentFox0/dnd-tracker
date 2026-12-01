'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import { useTranslator } from '@/lib/i18n/use-translator';

type CustomConditions = NonNullable<
    RulesFormState['data']['conditions']['custom']
>;

export function CustomConditionsList({
    custom,
    isPending,
    onRemove,
}: {
    custom: CustomConditions;
    isPending: boolean;
    onRemove: (c: { key: string; name: string }) => void;
}) {
    const t = useTranslations('rules');

    const tc = useTranslations('rules.customConditions');

    const tr = useTranslator('abilityRegistry');

    if (custom.length === 0) return null;

    return (
        (
            <div className="mt-3 space-y-2" data-testid="custom-conditions">
                <h4 className="text-sm font-semibold">
                    {t('sections.conditions.custom')}
                </h4>
                <ul className="space-y-2">
                    {custom.map((c) => (
                        <li
                            key={c.key}
                            className="rounded-sm border border-hud-line/50 p-2 text-sm"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <div className="font-medium">{c.name}</div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={isPending}
                                    aria-label={tc('removeAria', {
                                        name: c.name,
                                    })}
                                    title={tc('remove')}
                                    data-testid={`remove-${c.key}`}
                                    onClick={() => onRemove(c)}
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            </div>
                            {c.description && (
                                <p className="text-hud-muted">
                                    {c.description}
                                </p>
                            )}
                            {c.markers.length > 0 && (
                                <p className="text-xs text-hud-muted">
                                    {c.markers
                                        .map((m) =>
                                            tr(`options.condition.${m}`)
                                        )
                                        .join(', ')}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            </div>
        )
    );
}
