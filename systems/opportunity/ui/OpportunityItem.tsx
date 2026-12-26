import { useTranslations } from 'next-intl';

import { SwitchField } from '@/components/ui/switch-field';
import type { RulesFormState } from '@/lib/hooks/systems-kit';

export function OpportunityItem({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules');

    const actions = form.data.actions;

    if (!actions.enabled) return null;

    return (
        <SwitchField
            id="rules-actions-oa"
            label={t('sections.actions.opportunityAttacks')}
            checked={actions.opportunityAttacks !== false}
            onCheckedChange={(v) =>
                form.set('actions', { ...actions, opportunityAttacks: v })
            }
        />
    );
}
