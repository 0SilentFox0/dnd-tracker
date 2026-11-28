'use client';

import { useTranslations } from 'next-intl';

import { SelectField } from '@/components/ui/select-field';
import type { PlanRosterEntry } from '@/lib/hooks/battles';
import type { PlanRef, Who } from '@/types/battle-plan';

const INVALID = 'border-hud-crimson';

export function PlanParticipantSelect({
    label,
    value,
    entries,
    invalid,
    onChange,
}: {
    label: string;
    value: PlanRef;
    entries: PlanRosterEntry[];
    invalid?: boolean;
    onChange: (ref: PlanRef) => void;
}) {
    const t = useTranslations('battlePlan');

    const options = entries.map((e) => ({ value: e.ref, label: e.name }));

    return (
        <div>
            <SelectField
                aria-label={label}
                value={value}
                options={options}
                placeholder={t('editor.participant')}
                onValueChange={onChange}
                triggerClassName={invalid ? INVALID : undefined}
            />
            {invalid && (
                <p role="alert" className="mt-1 text-xs text-hud-crimson-fg">
                    {t('errors.invalidRef')}
                </p>
            )}
        </div>
    );
}

const kindOf = (who: Who) =>
    who === 'any' ? 'any' : 'side' in who ? who.side : 'participant';

export function PlanWhoField({
    value,
    entries,
    invalid,
    onChange,
}: {
    value: Who;
    entries: PlanRosterEntry[];
    invalid?: boolean;
    onChange: (who: Who) => void;
}) {
    const t = useTranslations('battlePlan');

    const kind = kindOf(value);

    const pick = (next: string) => {
        if (next === 'any') onChange('any');
        else if (next === 'ally' || next === 'enemy')
            onChange({ side: next });
        else onChange({ participantId: '' });
    };

    return (
        <div className="grid gap-2">
            <SelectField
                aria-label={t('editor.who')}
                value={kind}
                onValueChange={pick}
                options={[
                    { value: 'any', label: t('who.any') },
                    { value: 'ally', label: t('side.ally') },
                    { value: 'enemy', label: t('side.enemy') },
                    { value: 'participant', label: t('editor.specific') },
                ]}
            />
            {typeof value === 'object' && 'participantId' in value && (
                <PlanParticipantSelect
                    label={t('editor.participant')}
                    value={value.participantId}
                    entries={entries}
                    invalid={invalid}
                    onChange={(participantId) => onChange({ participantId })}
                />
            )}
        </div>
    );
}
