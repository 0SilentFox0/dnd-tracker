import { useTranslations } from 'next-intl';

import { NumberField } from '@/components/rules/NumberField';
import { RulesSection } from '@/components/rules/RulesSection';
import { SwitchField } from '@/components/ui/switch-field';
import type { RulesFormState } from '@/lib/hooks/systems-kit';

export function MoraleSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rulesMorale');

    const morale = form.data.morale;

    return (
        <RulesSection mechanic="morale">
            <SwitchField
                id="rules-morale-enabled"
                label={t('enabled')}
                checked={morale.enabled}
                onCheckedChange={(enabled) =>
                    form.set('morale', { ...morale, enabled })
                }
            />
            <NumberField
                label={t('cap')}
                value={morale.cap}
                range={[1, 10]}
                disabled={!morale.enabled}
                onCommit={(cap) => form.set('morale', { ...morale, cap })}
            />
        </RulesSection>
    );
}
