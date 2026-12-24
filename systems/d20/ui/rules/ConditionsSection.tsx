'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ConditionUsageDialog } from './ConditionUsageDialog';
import { CustomConditionsList } from './CustomConditionsList';

import { RulesSection } from '@/components/rules/RulesSection';
import { SwitchField } from '@/components/ui/switch-field';
import {
    type RulesFormState,
    useRemoveCustomCondition,
} from '@/lib/hooks/systems-kit';

export function ConditionsSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules');

    const { remove, isPending, usage, closeUsage } = useRemoveCustomCondition(
        form.campaignId
    );

    const [target, setTarget] = useState('');

    const base = `/campaigns/${form.campaignId}`;

    const onRemove = (c: { key: string; name: string }) => {
        setTarget(c.name);
        void remove(c);
    };

    const conditions = form.data.conditions;

    const custom = conditions.custom ?? [];

    return (
        <RulesSection mechanic="conditions">
            <SwitchField
                id="rules-conditions-enabled"
                label={t('sections.conditions.enabled')}
                checked={conditions.enabled}
                onCheckedChange={(v) =>
                    form.set('conditions', { ...conditions, enabled: v })
                }
            />
            <SwitchField
                id="rules-conditions-exhaustion"
                label={t('sections.conditions.exhaustion')}
                checked={conditions.exhaustion === '2024'}
                onCheckedChange={(v) =>
                    form.set('conditions', {
                        ...conditions,
                        exhaustion: v ? '2024' : '2014',
                    })
                }
            />
            <CustomConditionsList
                custom={custom}
                isPending={isPending}
                onRemove={onRemove}
            />
            <ConditionUsageDialog
                usage={usage}
                target={target}
                base={base}
                onClose={closeUsage}
            />
        </RulesSection>
    );
}
