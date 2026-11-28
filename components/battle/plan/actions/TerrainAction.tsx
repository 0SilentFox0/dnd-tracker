'use client';

import { useTranslations } from 'next-intl';

import { PlanCellPicker } from '../PlanCellPicker';
import type { ActionFormProps } from './types';

import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';

const KINDS = ['wall', 'barrier', 'hazard', 'difficult'] as const;

export function TerrainAction({
    action,
    roster,
    onChange,
}: ActionFormProps<'terrain'>) {
    const t = useTranslations('battlePlan');

    return (
        <div className="grid gap-2">
            <SelectField
                aria-label={t('editor.terrainKind')}
                value={action.kind}
                options={KINDS.map((k) => ({
                    value: k,
                    label: t(`terrainKind.${k}`),
                }))}
                onValueChange={(kind) =>
                    onChange({ ...action, kind: kind as (typeof KINDS)[number] })
                }
            />
            <Input
                aria-label={t('editor.terrainLabel')}
                placeholder={t('editor.terrainLabel')}
                value={action.label ?? ''}
                onChange={(e) =>
                    onChange({ ...action, label: e.target.value || undefined })
                }
            />
            {action.kind === 'barrier' && (
                <NumberInput
                    aria-label={t('editor.rounds')}
                    min={1}
                    value={action.rounds}
                    onChange={(rounds) => onChange({ ...action, rounds })}
                />
            )}
            <PlanCellPicker
                cells={action.cells}
                map={roster.map}
                onChange={(cells) => onChange({ ...action, cells })}
            />
        </div>
    );
}
