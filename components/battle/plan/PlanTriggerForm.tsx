'use client';

import { useTranslations } from 'next-intl';

import { PlanActionsField } from './PlanActionsField';
import { PlanConditionsField } from './PlanConditionsField';
import { PlanWhenField } from './PlanWhenField';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SwitchField } from '@/components/ui/switch-field';
import { PLAN_LIMITS } from '@/lib/constants/battle-plan';
import type { PlanRoster } from '@/lib/hooks/battles';
import type { PlanTrigger } from '@/types/battle-plan';

export interface PlanTriggerFormProps {
    trigger: PlanTrigger;
    roster: PlanRoster;
    campaignId: string;
    /** Server issue paths relative to the trigger (`when.participantId`, `actions.0…`) */
    issues: string[];
    onChange: (patch: Partial<PlanTrigger>) => void;
    addToReserve?: () => void;
    storedRefs?: ReadonlySet<string>;
}

export function PlanTriggerForm({
    trigger,
    roster,
    campaignId,
    issues,
    onChange,
    addToReserve,
    storedRefs,
}: PlanTriggerFormProps) {
    const t = useTranslations('battlePlan');

    const whenInvalid = issues.some((p) => p.startsWith('when.'));

    return (
        <div className="grid gap-4">
            <div className="grid gap-2">
                <Label htmlFor={`plan-label-${trigger.id}`}>
                    {t('editor.label')}
                </Label>
                <Input
                    id={`plan-label-${trigger.id}`}
                    maxLength={PLAN_LIMITS.label}
                    placeholder={t('editor.labelPlaceholder')}
                    value={trigger.label}
                    onChange={(e) => onChange({ label: e.target.value })}
                />
            </div>
            <PlanWhenField
                value={trigger.when}
                entries={roster.entries}
                invalid={whenInvalid}
                onChange={(when) => onChange({ when })}
            />
            <PlanConditionsField
                value={trigger.conditions}
                entries={roster.entries}
                issues={issues}
                onChange={(conditions) => onChange({ conditions })}
            />
            <PlanActionsField
                value={trigger.actions}
                roster={roster}
                campaignId={campaignId}
                issues={issues}
                onChange={(actions) => onChange({ actions })}
                addToReserve={addToReserve}
                storedRefs={storedRefs}
            />
            <SwitchField
                id={`plan-repeat-${trigger.id}`}
                label={t('repeat')}
                checked={trigger.repeat}
                onCheckedChange={(repeat) => onChange({ repeat })}
            />
        </div>
    );
}
