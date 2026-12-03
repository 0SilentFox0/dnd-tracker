'use client';

import { useTranslations } from 'next-intl';

import { PlanParticipantSelect, PlanWhoField } from './PlanWhoField';

import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import type { PlanRosterEntry } from '@/lib/hooks/battles';
import { newPlanEvent } from '@/lib/hooks/battles';
import { clamp } from '@/lib/utils/common/clamp';
import type { PlanEvent } from '@/types/battle-plan';

const GROUPS: {
    key: 'round' | 'turn' | 'health' | 'exit';
    types: PlanEvent['type'][];
}[] = [
    { key: 'round', types: ['roundStart', 'roundEnd'] },
    { key: 'turn', types: ['turnStart'] },
    { key: 'health', types: ['hpCrossBelow'] },
    { key: 'exit', types: ['down', 'dead', 'aliveAtMost'] },
];

const clampPercent = (v: number | undefined) =>
    clamp(v ?? 1, 1, 99);

interface PlanWhenFieldProps {
    value: PlanEvent;
    entries: PlanRosterEntry[];
    invalid?: boolean;
    onChange: (event: PlanEvent) => void;
}

export function PlanWhenField({
    value,
    entries,
    invalid,
    onChange,
}: PlanWhenFieldProps) {
    const t = useTranslations('battlePlan');

    const groups = GROUPS.map((g) => ({
        label: t(`editor.eventGroup.${g.key}`),
        options: g.types.map((type) => ({
            value: type,
            label: t(`eventType.${type}`),
        })),
    }));

    return (
        <div className="grid gap-2">
            <Label>{t('editor.event')}</Label>
            <SelectField
                aria-label={t('editor.event')}
                value={value.type}
                groups={groups}
                onValueChange={(type) =>
                    onChange(newPlanEvent(type as PlanEvent['type']))
                }
            />
            {(value.type === 'roundStart' || value.type === 'roundEnd') && (
                <NumberInput
                    aria-label={t('editor.round')}
                    min={1}
                    value={value.round}
                    onChange={(v) =>
                        onChange({ ...value, round: Math.max(1, v ?? 1) })
                    }
                />
            )}
            {value.type === 'turnStart' && (
                <PlanParticipantSelect
                    label={t('editor.participant')}
                    value={value.participantId}
                    entries={entries}
                    invalid={invalid}
                    onChange={(participantId) =>
                        onChange({ ...value, participantId })
                    }
                />
            )}
            {value.type === 'hpCrossBelow' && (
                <NumberInput
                    aria-label={t('editor.percent')}
                    min={1}
                    max={99}
                    value={value.percent}
                    onChange={(v) =>
                        onChange({ ...value, percent: clampPercent(v) })
                    }
                />
            )}
            {(value.type === 'hpCrossBelow' ||
                value.type === 'down' ||
                value.type === 'dead') && (
                <PlanWhoField
                    value={value.who}
                    entries={entries}
                    invalid={invalid}
                    onChange={(who) => onChange({ ...value, who })}
                />
            )}
            {value.type === 'aliveAtMost' && (
                <div className="grid grid-cols-2 gap-2">
                    <SelectField
                        aria-label={t('editor.side')}
                        value={value.side}
                        onValueChange={(side) =>
                            onChange({
                                ...value,
                                side: side as 'ally' | 'enemy',
                            })
                        }
                        options={[
                            { value: 'ally', label: t('side.ally') },
                            { value: 'enemy', label: t('side.enemy') },
                        ]}
                    />
                    <NumberInput
                        aria-label={t('editor.count')}
                        min={0}
                        value={value.count}
                        onChange={(v) =>
                            onChange({ ...value, count: Math.max(0, v ?? 0) })
                        }
                    />
                </div>
            )}
        </div>
    );
}
