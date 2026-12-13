import { useTranslations } from 'next-intl';

import { RulesSection } from '../RulesSection';

import { LabeledInput } from '@/components/ui/labeled-input';
import { SwitchField } from '@/components/ui/switch-field';
import type { RulesFormState } from '@/lib/hooks/campaigns';

export function DefaultAttacksSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules');

    const a = form.data.defaultAttacks;

    return (
        <RulesSection mechanic="defaultAttacks">
            <div className="grid gap-3 sm:grid-cols-3">
                <LabeledInput
                    label={t('sections.defaultAttacks.melee')}
                    maxLength={60}
                    value={a.meleeName}
                    onChange={(e) =>
                        form.set('defaultAttacks', {
                            ...a,
                            meleeName: e.target.value,
                        })
                    }
                />
                <LabeledInput
                    label={t('sections.defaultAttacks.ranged')}
                    maxLength={60}
                    value={a.rangedName}
                    onChange={(e) =>
                        form.set('defaultAttacks', {
                            ...a,
                            rangedName: e.target.value,
                        })
                    }
                />
                <LabeledInput
                    label={t('sections.defaultAttacks.weapon')}
                    maxLength={60}
                    value={a.weaponName}
                    onChange={(e) =>
                        form.set('defaultAttacks', {
                            ...a,
                            weaponName: e.target.value,
                        })
                    }
                />
            </div>
            <SwitchField
                id="rules-default-attacks-ranged-enabled"
                label={t('sections.defaultAttacks.rangedEnabled')}
                checked={a.rangedEnabled !== false}
                onCheckedChange={(rangedEnabled) =>
                    form.set('defaultAttacks', { ...a, rangedEnabled })
                }
            />
        </RulesSection>
    );
}
