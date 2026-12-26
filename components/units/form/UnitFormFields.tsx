'use client';

import {
    BookOpen,
    Scroll,
    ShieldPlus,
    Swords,
    WandSparkles,
    Zap,
} from 'lucide-react';

import { UNIT_FORM_TAB, type UnitFormTabId } from './unit-form-tabs';
import { UnitBasicTab } from './UnitBasicTab';
import { UnitImmunities } from './UnitImmunities';
import { UnitLoreTab } from './UnitLoreTab';
import { UnitStatblockFields } from './UnitStatblockFields';

import { AbilityListEditor } from '@/components/abilities';
import { type HudTab } from '@/components/hud/form';
import { ScaleStartFields } from '@/components/rules/scales/ScaleStartFields';
import { systemUiOf } from '@/components/systems';
import { UnitAttacks } from '@/components/units/form/attacks/UnitAttacks';
import { UnitKnownSpells } from '@/components/units/form/spellcasting/UnitKnownSpells';
import { UnitSpellcastingFields } from '@/components/units/form/spellcasting/UnitSpellcastingFields';
import type { UnitFormFieldsState } from '@/lib/hooks/units/form';
import type { Translator } from '@/lib/i18n/translate/translator';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';

interface UnitFormFieldsProps {
    campaignId: string;
    unitId?: string;
    editor: UnitFormFieldsState;
    abilityIssues?: ConversionIssue[];
    t: Translator;
}

export function unitFormTabs({
    campaignId,
    unitId,
    editor,
    abilityIssues,
    t,
}: UnitFormFieldsProps): HudTab<UnitFormTabId>[] {
    const { data: formData, change } = editor.form;

    const { spells, monsterStats, system, modules } = editor.options;

    const Ui = system ? systemUiOf(system, modules) : undefined;

    return [
        {
            id: UNIT_FORM_TAB.basic,
            label: t('common.tabs.basic'),
            icon: <BookOpen />,
            content: <UnitBasicTab editor={editor} t={t} />,
        },
        {
            id: UNIT_FORM_TAB.combat,
            label: t('units.form.tabs.combat'),
            icon: <Swords />,
            content: (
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
                        onChange={(characteristics) =>
                            change({ characteristics })
                        }
                    />
                    {formData.cr != null && (
                        <UnitStatblockFields
                            part="combat"
                            formData={formData}
                            onChange={change}
                        >
                            {Ui?.unitCombatFields?.map((Field, i) => (
                                <Field
                                    key={i}
                                    formData={formData}
                                    onChange={change}
                                />
                            ))}
                        </UnitStatblockFields>
                    )}
                </>
            ),
        },
        {
            id: UNIT_FORM_TAB.actions,
            label: t('units.form.tabs.actions'),
            icon: <Zap />,
            content: (
                <UnitAttacks
                    formData={formData}
                    onChange={change}
                    modifiers={!!Ui?.formParts?.unitAttackModifiers}
                />
            ),
        },
        {
            id: UNIT_FORM_TAB.traits,
            label: t('units.form.tabs.traits'),
            icon: <ShieldPlus />,
            invalid:
                editor.abilities.errors > 0 || (abilityIssues?.length ?? 0) > 0,
            content: (
                <AbilityListEditor
                    campaignId={campaignId}
                    performChoices={{ attacks: formData.attacks ?? [], spells }}
                    value={formData.abilities ?? []}
                    onChange={(abilities) => change({ abilities })}
                    issues={abilityIssues}
                    onValidityChange={editor.abilities.onValidityChange}
                />
            ),
        },
        {
            id: UNIT_FORM_TAB.magic,
            label:
                formData.cr != null
                    ? t('units.form.tabs.spells')
                    : t('units.form.tabs.magic'),
            icon: <WandSparkles />,
            content:
                formData.cr != null ? (
                    <UnitSpellcastingFields
                        formData={formData}
                        spells={spells}
                        onChange={change}
                    />
                ) : (
                    <UnitKnownSpells
                        formData={formData}
                        spells={spells}
                        onChange={change}
                    />
                ),
        },
        {
            id: UNIT_FORM_TAB.lore,
            label: t('units.form.tabs.lore'),
            icon: <Scroll />,
            content: (
                <UnitLoreTab
                    campaignId={campaignId}
                    unitId={unitId}
                    editor={editor}
                    t={t}
                />
            ),
        },
    ];
}
