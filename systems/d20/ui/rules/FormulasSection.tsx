import { useTranslations } from 'next-intl';

import { NumberField } from '@/components/rules/NumberField';
import { RulesSection } from '@/components/rules/RulesSection';
import type { RulesFormState } from '@/lib/hooks/systems-kit';
import { proficiencyForLevel } from '@/systems/d20/rules/proficiency/level';

export function FormulasSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules');

    const f = form.data.formulas;

    const set = (patch: Partial<typeof f>) =>
        form.set('formulas', { ...f, ...patch });

    return (
        <RulesSection mechanic="formulas">
            <NumberField
                label={t('sections.formulas.saveDcBase')}
                value={f.saveDcBase}
                range={[0, 20]}
                onCommit={(saveDcBase) => set({ saveDcBase })}
            />
            <NumberField
                label={t('sections.formulas.proficiencyBase')}
                value={f.proficiencyBase}
                range={[0, 10]}
                onCommit={(proficiencyBase) => set({ proficiencyBase })}
            />
            <NumberField
                label={t('sections.formulas.proficiencyEvery')}
                value={f.proficiencyEvery}
                range={[1, 20]}
                onCommit={(proficiencyEvery) => set({ proficiencyEvery })}
            />
            <p className="text-sm text-hud-muted">
                {t('sections.formulas.preview', {
                    proficiency: proficiencyForLevel(5, f),
                })}
            </p>
        </RulesSection>
    );
}
