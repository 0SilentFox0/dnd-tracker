import { useTranslations } from 'next-intl';

import { RulesSection } from '@/components/rules/RulesSection';
import { SwitchField } from '@/components/ui/switch-field';
import type { RulesFormState } from '@/lib/hooks/systems-kit';

export function ClassesSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules');

    const classes = form.data.classes;

    return (
        <RulesSection mechanic="classes">
            <SwitchField
                id="rules-classes-enabled"
                label={t('sections.classes.enabled')}
                checked={classes.enabled}
                onCheckedChange={(v) =>
                    form.set('classes', { ...classes, enabled: v })
                }
            />
        </RulesSection>
    );
}
