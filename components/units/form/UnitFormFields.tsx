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
import { UnitAttacks } from './UnitAttacks';
import { UnitBasicInfo } from './UnitBasicInfo';
import { UnitImmunities } from './UnitImmunities';
import { UnitKnownSpells } from './UnitKnownSpells';
import { UnitProfileEditor } from './UnitProfileEditor';
import { UnitSpellcastingFields } from './UnitSpellcastingFields';
import { UnitStatblockFields } from './UnitStatblockFields';

import { AbilityListEditor } from '@/components/abilities';
import { IconUrlField } from '@/components/common/fields/IconUrlField';
import { type HudTab } from '@/components/hud/form';
import { systemUiOf } from '@/components/systems';
import type { UnitFormFieldsState } from '@/lib/hooks/units/form';
import type { Translator } from '@/lib/i18n/translator';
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
            content: (
                <div className="space-y-4">
                    <UnitBasicInfo
                        formData={formData}
                        options={editor.options}
                        onChange={change}
                    />
                    <IconUrlField
                        id="avatar"
                        label={t('units.basic.avatar')}
                        value={formData.avatar ?? ''}
                        onChange={(avatar) =>
                            change({ avatar: avatar || null })
                        }
                        fallbackText={formData.name || '?'}
                    />
                </div>
            ),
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
                    {formData.cr != null && (
                        <UnitStatblockFields
                            part="combat"
                            formData={formData}
                            onChange={change}
                            lair={!!Ui?.formParts?.unitLairResistances}
                        />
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
                <div className="space-y-6">
                    {formData.cr != null && (
                        <UnitStatblockFields
                            part="identity"
                            formData={formData}
                            onChange={change}
                        />
                    )}
                    {unitId ? (
                        <UnitProfileEditor
                            campaignId={campaignId}
                            unitId={unitId}
                        />
                    ) : (
                        <p className="text-sm text-hud-muted">
                            {t('units.form.loreHint')}
                        </p>
                    )}
                </div>
            ),
        },
    ];
}
