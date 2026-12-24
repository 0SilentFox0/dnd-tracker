import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud/HudSegmented';
import { NumberField } from '@/components/rules/NumberField';
import { RulesSection } from '@/components/rules/RulesSection';
import type { RulesFormState } from '@/lib/hooks/systems-kit';

export function InitiativeSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('rules');

    const i = form.data.initiative;

    return (
        <RulesSection mechanic="initiative">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span aria-hidden className="text-hud-ink">
                    {t('sections.initiative.mode')}
                </span>
                <HudSegmented
                    id="rules-initiative-mode"
                    label={t('sections.initiative.mode')}
                    value={i.mode}
                    onValueChange={(mode) =>
                        form.set('initiative', { ...i, mode })
                    }
                    options={[
                        {
                            value: 'static',
                            label: t('sections.initiative.modeStatic'),
                        },
                        {
                            value: 'roll',
                            label: t('sections.initiative.modeRoll'),
                        },
                    ]}
                />
            </div>
            <NumberField
                label={t('sections.initiative.min')}
                value={i.heroMin}
                range={[0, 50]}
                onCommit={(heroMin) =>
                    form.set('initiative', { ...i, heroMin })
                }
            />
            <NumberField
                label={t('sections.initiative.max')}
                value={i.heroMax}
                range={[0, 50]}
                onCommit={(heroMax) =>
                    form.set('initiative', { ...i, heroMax })
                }
            />
        </RulesSection>
    );
}
