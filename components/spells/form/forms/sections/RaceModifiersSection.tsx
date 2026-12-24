'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import type { SpellFormFieldsProps } from '../../fields/SpellFormBasicFields';

import { HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import type { IdName } from '@/types/common';

export function RaceModifiersSection({
    formData,
    setFormData,
    races,
}: SpellFormFieldsProps & { races: IdName[] }) {
    const t = useTranslations('spellEditor.effects');

    const tc = useTranslations('common.actions');

    const rows = formData.raceModifiers;

    const setRows = (raceModifiers: typeof rows) =>
        setFormData({ ...formData, raceModifiers });

    const patchRow = (i: number, patch: Partial<(typeof rows)[number]>) =>
        setRows(rows.map((row, j) => (j === i ? { ...row, ...patch } : row)));

    return (
        <HudSection title={t('raceTitle')}>
            <p className="mb-2 text-xs text-muted-foreground">
                {t('raceHint')}
            </p>
            <ul className="space-y-2">
                {rows.map((m, i) => (
                    <li key={i} className="flex items-center gap-2">
                        <SelectField
                            value={m.raceId}
                            onValueChange={(raceId) => patchRow(i, { raceId })}
                            placeholder={t('racePlaceholder')}
                            options={races.map((r) => ({
                                value: r.id,
                                label: r.name,
                            }))}
                            triggerClassName="flex-1"
                        />
                        <NumberInput
                            aria-label={t('percent')}
                            min={-100}
                            max={200}
                            emptyValue={0}
                            value={m.percent}
                            onChange={(percent) => patchRow(i, { percent })}
                            className="w-24"
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={tc('remove')}
                            onClick={() =>
                                setRows(rows.filter((_, j) => j !== i))
                            }
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </li>
                ))}
            </ul>
            <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2"
                disabled={races.length === 0}
                onClick={() =>
                    setRows([
                        ...rows,
                        { raceId: races[0]?.id ?? '', percent: -100 },
                    ])
                }
            >
                {t('addRace')}
            </Button>
        </HudSection>
    );
}
