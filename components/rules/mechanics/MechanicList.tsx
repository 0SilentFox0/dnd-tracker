'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, TriangleAlert } from 'lucide-react';

import { useConflictText } from './ConflictNotes';

import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { useCustomMechanics } from '@/lib/hooks/mechanics';
import { useText } from '@/lib/i18n/use-text';
import { cn } from '@/lib/utils';

export function MechanicList({
    mechanics,
}: {
    mechanics: ReturnType<typeof useCustomMechanics>;
}) {
    const t = useTranslations('rules.customMechanics');

    const { list, selected, conflicts, issuesOf, canAdd, templates, actions } =
        mechanics;

    const [picking, setPicking] = useState(false);

    const conflictText = useConflictText();

    const text = useText();

    const warningOf = (id: string) =>
        conflicts
            .filter((c) => c.mechanicIds.includes(id))
            .map(conflictText)
            .join('. ');

    const open = picking || list.length === 0;

    return (
        <div className="space-y-2">
            {list.length > 0 && (
                <ul className="space-y-1">
                    {list.map((m) => (
                        <li key={m.id} className="flex items-center gap-3">
                            <Switch
                                aria-label={t('enabledAria', { name: m.name })}
                                checked={m.enabled}
                                onCheckedChange={() => actions.toggle(m.id)}
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                aria-current={
                                    m.id === selected?.id ? 'true' : undefined
                                }
                                onClick={() => actions.select(m.id)}
                                className={cn(
                                    'min-w-0 flex-1 justify-start gap-2 border border-transparent',
                                    m.id === selected?.id &&
                                        'border-hud-accent/45 bg-hud-accent/10',
                                    !m.enabled && 'text-hud-muted'
                                )}
                            >
                                <span className="truncate">
                                    {m.name || t('newName')}
                                </span>
                                {issuesOf(m).length > 0 && (
                                    <TriangleAlert
                                        role="img"
                                        aria-label={issuesOf(m)
                                            .map(text)
                                            .join('. ')}
                                        className="size-4 shrink-0 text-hud-danger"
                                    />
                                )}
                                {warningOf(m.id) && (
                                    <TriangleAlert
                                        role="img"
                                        aria-label={warningOf(m.id)}
                                        className="size-4 shrink-0 text-hud-accent-fg"
                                    />
                                )}
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            {!open && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canAdd}
                    onClick={() => setPicking(true)}
                >
                    <Plus aria-hidden />
                    {t('add')}
                </Button>
            )}
            {open && canAdd && (
                <div className="flex flex-wrap gap-2">
                    {templates.map((id) => (
                        <Button
                            key={id}
                            type="button"
                            variant="outline"
                            size="tile"
                            onClick={() => {
                                actions.add(id);
                                setPicking(false);
                            }}
                        >
                            <span>{t(`templates.${id}`)}</span>
                            <span className="text-xs font-normal text-hud-muted">
                                {t(`templateHints.${id}`)}
                            </span>
                        </Button>
                    ))}
                </div>
            )}
        </div>
    );
}
