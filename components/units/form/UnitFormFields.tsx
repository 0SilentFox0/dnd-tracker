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
import { UnitCombatTab } from './UnitCombatTab';
import { UnitLoreTab } from './UnitLoreTab';

import { AbilityListEditor } from '@/components/abilities';
import { type HudTab } from '@/components/hud/form';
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

    const { spells, system, modules } = editor.options;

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
            content: <UnitCombatTab editor={editor} />,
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
                        limits={editor.options.limits}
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
