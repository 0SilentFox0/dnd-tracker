'use client';

import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';

import { AddLine } from './AddLine';

import { HudButton } from '@/components/hud';
import { LegendColorPicker } from '@/components/scenario/editor/chrome/LegendColorPicker';
import { Input } from '@/components/ui/input';
import { SCENARIO_MAX_LEGEND } from '@/lib/constants/campaign/scenario';
import type { PageForm } from '@/lib/hooks/scenario';

export function LegendFields({
    legend: { items, add, patch, remove },
}: {
    legend: PageForm['legend'];
}) {
    const t = useTranslations('scenario.props');

    const tActions = useTranslations('common.actions');

    const tLegend = useTranslations('scenario.legendKinds');

    return (
        <div className="sd-field">
            <span className="sd-field-label">{t('legend')}</span>
            {items.length > 0 && (
                <ul className="sd-legend-edit">
                    {items.map((item, i) => (
                        <li key={i}>
                            <LegendColorPicker
                                entry={item}
                                onChange={(color) => patch(i, { color })}
                            />
                            <Input
                                aria-label={t('legendLabel')}
                                title={item.label}
                                value={item.label}
                                maxLength={80}
                                onChange={(e) =>
                                    patch(i, { label: e.target.value })
                                }
                            />
                            <HudButton
                                type="button"
                                className="sd-legend-x"
                                aria-label={`${tActions('remove')}: ${item.label}`}
                                title={tActions('remove')}
                                onClick={() => remove(i)}
                            >
                                <X className="size-4" aria-hidden />
                            </HudButton>
                        </li>
                    ))}
                </ul>
            )}
            {items.length < SCENARIO_MAX_LEGEND && (
                <AddLine
                    icon={Plus}
                    label={t('addLegend')}
                    onClick={() => add({ kind: 'read', label: tLegend('read') })}
                />
            )}
        </div>
    );
}
