'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { ScaleSectionState } from '@/lib/hooks/mechanics';
import { cn } from '@/lib/utils';
import type { Scale } from '@/lib/utils/rules/scales/schema';

function ScaleRow({
    scale,
    scales,
}: {
    scale: Scale;
    scales: ScaleSectionState;
}) {
    const t = useTranslations('rulesBuilder.scales');

    const { selected, conflicts, issuesOf, nameOf, actions } = scales;

    const name = nameOf(scale) || t('newName');

    const current = scale.id === selected?.id;

    const broken = issuesOf(scale).length > 0;

    const warned = conflicts.some((c) => c.scale?.id === scale.id);

    return (
        <li className="flex items-center gap-1">
            <Switch
                aria-label={t('enabledAria', { name })}
                checked={scale.enabled}
                onCheckedChange={() => actions.toggle(scale)}
                className="mr-2"
            />
            <Button
                type="button"
                variant="ghost"
                aria-current={current ? 'true' : undefined}
                onClick={() => actions.select(scale.id)}
                className={cn(
                    'min-w-0 flex-1 justify-start gap-2 border border-transparent',
                    current && 'border-hud-accent/45 bg-hud-accent/10',
                    !scale.enabled && 'text-hud-muted'
                )}
            >
                <span
                    aria-hidden
                    className="size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: scale.color }}
                />
                <span className="truncate">{name}</span>
                {(broken || warned) && (
                    <TriangleAlert
                        aria-hidden
                        className={cn(
                            'size-4 shrink-0',
                            broken ? 'text-hud-danger' : 'text-hud-accent-fg'
                        )}
                    />
                )}
            </Button>
        </li>
    );
}

export function ScaleList({ scales }: { scales: ScaleSectionState }) {
    const t = useTranslations('rulesBuilder.scales');

    const { own, ready, canAdd, limit, starters, actions } = scales;

    const [picking, setPicking] = useState(false);

    return (
        <div className="space-y-4">
            {ready.length > 0 && (
                <div className="space-y-2">
                    <h3 className="hud-sc text-sm text-hud-soft">
                        {t('ready')}
                    </h3>
                    <ul className="space-y-1">
                        {ready.map((scale) => (
                            <ScaleRow
                                key={scale.id}
                                scale={scale}
                                scales={scales}
                            />
                        ))}
                    </ul>
                </div>
            )}
            <div className="space-y-2">
                <h3 className="hud-sc text-sm text-hud-soft">{t('yours')}</h3>
                {own.length > 0 ? (
                    <ul className="space-y-1">
                        {own.map((scale) => (
                            <ScaleRow
                                key={scale.id}
                                scale={scale}
                                scales={scales}
                            />
                        ))}
                    </ul>
                ) : (
                    <p className="text-sm text-hud-muted">{t('noneYet')}</p>
                )}
                {!canAdd && (
                    <p className="text-sm text-hud-muted">
                        {t('limit', { max: limit })}
                    </p>
                )}
                {picking && canAdd ? (
                    <div className="flex flex-wrap gap-2">
                        {starters.map((id) => (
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
                ) : (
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
            </div>
        </div>
    );
}
