'use client';

import { UnitImmunities } from './UnitImmunities';
import { UnitStatblockFields } from './UnitStatblockFields';

import { ScaleStartFields } from '@/components/rules/scales/ScaleStartFields';
import { systemUiOf } from '@/components/systems';
import type { UnitFormFieldsState } from '@/lib/hooks/units/form';

export function UnitCombatTab({
    campaignId,
    editor,
}: {
    campaignId: string;
    editor: UnitFormFieldsState;
}) {
    const { data: formData, change } = editor.form;

    const { monsterStats, system, modules } = editor.options;

    const Ui = system ? systemUiOf(system, modules) : undefined;

    return (
        <>
            {Ui && (
                <Ui.UnitStatsFields
                    formData={formData}
                    onChange={change}
                    monsterStats={monsterStats}
                />
            )}
            <UnitImmunities formData={formData} onChange={change} />
            <ScaleStartFields
                campaignId={campaignId}
                who="units"
                characteristics={formData.characteristics ?? undefined}
                onChange={(characteristics) => change({ characteristics })}
            />
            {formData.cr != null && (
                <UnitStatblockFields
                    part="combat"
                    formData={formData}
                    onChange={change}
                >
                    {Ui?.unitCombatFields?.map((Field, i) => (
                        <Field key={i} formData={formData} onChange={change} />
                    ))}
                </UnitStatblockFields>
            )}
        </>
    );
}
