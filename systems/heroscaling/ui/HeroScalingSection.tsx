'use client';

import { useTranslations } from 'next-intl';

import { DiceTableEditor } from './DiceTableEditor';

import { NumberField } from '@/components/rules/NumberField';
import { RulesSection } from '@/components/rules/RulesSection';
import { AttackType } from '@/lib/constants/battle';
import type { RulesFormState } from '@/lib/hooks/systems-kit';

export function HeroScalingSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rulesHeroScaling');

    const h = form.data.heroScaling;

    const set = (patch: Partial<typeof h>) =>
        form.set('heroScaling', { ...h, ...patch });

    return (
        <RulesSection mechanic="heroScaling">
            <div className="grid gap-3 sm:grid-cols-2">
                <NumberField
                    label={t('hpBaseLevels')}
                    value={h.hpBaseLevels}
                    range={[0, 10]}
                    onCommit={(hpBaseLevels) => set({ hpBaseLevels })}
                />
                <NumberField
                    label={t('hpConCoefficient')}
                    value={h.hpConCoefficient}
                    range={[0, 5]}
                    decimal
                    onCommit={(hpConCoefficient) => set({ hpConCoefficient })}
                />
            </div>
            <div className="mt-4 space-y-5">
                <DiceTableEditor
                    title={t('melee')}
                    type={AttackType.MELEE}
                    table={h.meleeDiceByLevel}
                    onChange={(meleeDiceByLevel) => set({ meleeDiceByLevel })}
                />
                <DiceTableEditor
                    title={t('ranged')}
                    type={AttackType.RANGED}
                    table={h.rangedDiceByLevel}
                    onChange={(rangedDiceByLevel) => set({ rangedDiceByLevel })}
                />
            </div>
        </RulesSection>
    );
}
