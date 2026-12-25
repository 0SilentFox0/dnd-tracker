import { useTranslations } from 'next-intl';

import { useHasRule } from '@/components/rules/RulesPaths';
import type { RulesSectionProps } from '@/components/systems/types';
import { SwitchField } from '@/components/ui/switch-field';

export function LongRestHitDice({ form }: RulesSectionProps) {
    const t = useTranslations('rules');

    const has = useHasRule();

    const section = form.data.outOfCombat;

    if (!section.persistResources || !has('outOfCombat.longRestHitDice'))
        return null;

    return (
        <SwitchField
            id="rules-ooc-hit-dice"
            label={t('sections.outOfCombat.longRestHitDice')}
            checked={section.longRestHitDice === 'all'}
            onCheckedChange={(v) =>
                form.set('outOfCombat', {
                    ...section,
                    longRestHitDice: v ? 'all' : 'half',
                })
            }
        />
    );
}
