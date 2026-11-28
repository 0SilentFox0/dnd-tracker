'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { PlanParticipantSelect, PlanWhoField } from './PlanWhoField';

import { HudIconButton } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import type { PlanRosterEntry } from '@/lib/hooks/battles';
import type { PlanCondition } from '@/types/battle-plan';

type ConditionType = PlanCondition['type'];

const DEFAULTS: Record<ConditionType, PlanCondition> = {
    roundAtLeast: { type: 'roundAtLeast', n: 2 },
    hpBelow: { type: 'hpBelow', who: 'any', percent: 50 },
    hpAbove: { type: 'hpAbove', who: 'any', percent: 50 },
    alive: { type: 'alive', participantId: '' },
};

const TYPES = Object.keys(DEFAULTS) as ConditionType[];

interface PlanConditionsFieldProps {
    value: PlanCondition[];
    entries: PlanRosterEntry[];
    issues: string[];
    onChange: (conditions: PlanCondition[]) => void;
}

export function PlanConditionsField({
    value,
    entries,
    issues,
    onChange,
}: PlanConditionsFieldProps) {
    const t = useTranslations('battlePlan');

    const options = TYPES.map((type) => ({
        value: type,
        label: t(`conditionType.${type}`),
    }));

    const replace = (i: number, c: PlanCondition) =>
        onChange(value.map((x, k) => (k === i ? c : x)));

    return (
        <div className="grid gap-3">
            <Label>{t('editor.conditions')}</Label>
            {value.map((c, i) => {
                const invalid = issues.some((p) =>
                    p.startsWith(`conditions.${i}.`)
                );

                return (
                    <div
                        key={i}
                        data-testid="plan-condition"
                        className="ds-inset grid gap-2 rounded-lg p-2"
                    >
                        <div className="flex items-center gap-2">
                            <div className="min-w-0 flex-1">
                                <SelectField
                                    aria-label={t('editor.conditions')}
                                    value={c.type}
                                    options={options}
                                    onValueChange={(type) =>
                                        replace(i, DEFAULTS[type as ConditionType])
                                    }
                                />
                            </div>
                            <HudIconButton
                                type="button"
                                tone="muted"
                                aria-label={t('editor.delete')}
                                onClick={() =>
                                    onChange(value.filter((_, k) => k !== i))
                                }
                            >
                                <X className="size-4" />
                            </HudIconButton>
                        </div>
                        {c.type === 'roundAtLeast' && (
                            <NumberInput
                                aria-label={t('editor.round')}
                                min={1}
                                value={c.n}
                                onChange={(n) =>
                                    replace(i, { ...c, n: Math.max(1, n ?? 1) })
                                }
                            />
                        )}
                        {(c.type === 'hpBelow' || c.type === 'hpAbove') && (
                            <>
                                <PlanWhoField
                                    value={c.who}
                                    entries={entries}
                                    invalid={invalid}
                                    onChange={(who) => replace(i, { ...c, who })}
                                />
                                {typeof c.who === 'object' &&
                                    'side' in c.who && (
                                        <SwitchField
                                            id={`cond-all-${i}`}
                                            label={t('editor.allOf')}
                                            checked={!!c.all}
                                            onCheckedChange={(all) =>
                                                replace(i, {
                                                    ...c,
                                                    all: all ? true : undefined,
                                                })
                                            }
                                        />
                                    )}
                                <NumberInput
                                    aria-label={t('editor.percent')}
                                    min={1}
                                    max={99}
                                    value={c.percent}
                                    onChange={(v) =>
                                        replace(i, {
                                            ...c,
                                            percent: Math.min(
                                                99,
                                                Math.max(1, v ?? 1)
                                            ),
                                        })
                                    }
                                />
                            </>
                        )}
                        {c.type === 'alive' && (
                            <PlanParticipantSelect
                                label={t('editor.participant')}
                                value={c.participantId}
                                entries={entries}
                                invalid={invalid}
                                onChange={(participantId) =>
                                    replace(i, { ...c, participantId })
                                }
                            />
                        )}
                    </div>
                );
            })}
            <SelectField
                aria-label={t('editor.addCondition')}
                value=""
                placeholder={t('editor.addCondition')}
                options={options}
                onValueChange={(type) =>
                    onChange([...value, DEFAULTS[type as ConditionType]])
                }
            />
        </div>
    );
}
