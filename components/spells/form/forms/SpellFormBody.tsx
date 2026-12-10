'use client';

import { useTranslations } from 'next-intl';
import {
    BookOpen,
    Clapperboard,
    Ellipsis,
    Flame,
    Radio,
    Scroll,
    SlidersHorizontal,
    Sparkles,
    Zap,
} from 'lucide-react';

import { SpellComponentsFields } from '../fields/SpellComponentsFields';
import {
    SpellAppearanceField,
    SpellDescriptionField,
    SpellFormBasicFields,
    SpellIconField,
} from '../fields/SpellFormBasicFields';
import { SpellFormPowerFields } from '../fields/SpellFormPowerFields';
import { SpellFxFields } from '../fields/SpellFxFields';
import type { SpellFormData } from '../spell-form-defaults';
import { SPELL_FORM_TAB, type SpellFormTabId } from '../spell-form-tabs';
import { SpellFormEffects } from './SpellFormEffects';
import { SpellProfileEditor } from './SpellProfileEditor';

import { HudForm, type HudTab } from '@/components/hud/form';
import { systemUiOf } from '@/components/systems';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useRuleSystem } from '@/lib/hooks/systems';
import { isUtilitySpell } from '@/lib/utils/spells/model/execution';
import {
    SPELL_EXECUTION_MODES,
    type SpellExecutionMode,
} from '@/lib/utils/spells/model/execution';
import type { IdName } from '@/types/common';

export interface SpellFormBodyProps {
    campaignId: string;
    spellId?: string;
    form: { data: SpellFormData; set: (data: SpellFormData) => void };
    spellGroups: IdName[];
    submit: {
        id: string;
        onSubmit: (e: React.FormEvent) => void;
        error?: string | null;
    };
}

export function SpellFormBody({
    campaignId,
    spellId,
    form,
    spellGroups,
    submit,
}: SpellFormBodyProps) {
    const t = useTranslations();

    const { data: formData, set: setFormData } = form;

    const { variables } = useAbilityComposition(campaignId);

    const classesEnabled = !!useCampaignRules(campaignId).data?.classes.enabled;

    const { key, system } = useRuleSystem({ campaignId });

    const Fields = key && systemUiOf(key).SpellMagicFields;

    const magic =
        system?.magic.tested && Fields
            ? { conditions: system.conditions?.catalog ?? [], Fields }
            : undefined;

    const utility = isUtilitySpell(formData);

    const setFx = (fx: SpellFormData['fx']) =>
        setFormData({ ...formData, fx });

    const tabs: HudTab<SpellFormTabId>[] = [
        {
            id: SPELL_FORM_TAB.basic,
            label: t('spellEditor.tabs.basic'),
            icon: <BookOpen />,
            content: (
                <div className="space-y-5">
                    {formData.executionMode === 'manual' && (
                        <p role="status">{t('spellEditor.body.manualNotice')}</p>
                    )}
                    <div>
                        <Label htmlFor="spell-execution-mode">
                            {t('spellEditor.body.execution.label')}
                        </Label>
                        <SelectField
                            id="spell-execution-mode"
                            value={formData.executionMode ?? 'native'}
                            onValueChange={(v) =>
                                setFormData({
                                    ...formData,
                                    executionMode: v as SpellExecutionMode,
                                })
                            }
                            options={SPELL_EXECUTION_MODES.map((mode) => ({
                                value: mode,
                                label: t(`spellEditor.body.execution.${mode}`),
                            }))}
                        />
                        <p className="mt-1 text-sm text-muted-foreground">
                            {t('spellEditor.body.execution.hint')}
                        </p>
                    </div>
                    <SpellFormBasicFields
                        formData={formData}
                        setFormData={setFormData}
                        spellGroups={spellGroups}
                        magic={!!magic}
                    />
                </div>
            ),
        },
        {
            id: SPELL_FORM_TAB.roll,
            label: t('spellEditor.tabs.power'),
            icon: <Zap />,
            content: (
                <SpellFormPowerFields
                    formData={formData}
                    setFormData={setFormData}
                    classesEnabled={classesEnabled}
                    magic={magic}
                    variables={variables}
                    utility={utility}
                />
            ),
        },
        ...(utility
            ? []
            : [
                  {
                      id: SPELL_FORM_TAB.effects,
                      label: t('spellEditor.tabs.effects'),
                      icon: <Sparkles />,
                      content: (
                          <SpellFormEffects
                              campaignId={campaignId}
                              part="effects"
                              formData={formData}
                              setFormData={setFormData}
                          />
                      ),
                  },
              ]),
        {
            id: SPELL_FORM_TAB.mechanics,
            label: t('spellEditor.tabs.mechanics'),
            icon: <SlidersHorizontal />,
            content: (
                <>
                    <SpellDescriptionField
                        formData={formData}
                        setFormData={setFormData}
                    />
                    <SpellComponentsFields
                        formData={formData}
                        setFormData={setFormData}
                    />
                    {!utility && (
                        <SpellFormEffects
                            campaignId={campaignId}
                            part="rules"
                            formData={formData}
                            setFormData={setFormData}
                        />
                    )}
                </>
            ),
        },
        {
            id: SPELL_FORM_TAB.animation,
            label: t('spellEditor.tabs.animation'),
            icon: <Clapperboard />,
            content: (
                <div className="space-y-4">
                    <SpellFxFields
                        only="archetype"
                        value={formData.fx}
                        onChange={setFx}
                    />
                    <SpellAppearanceField
                        formData={formData}
                        setFormData={setFormData}
                    />
                </div>
            ),
        },
        {
            id: SPELL_FORM_TAB.element,
            label: t('spellEditor.tabs.element'),
            icon: <Flame />,
            content: (
                <SpellFxFields
                    only="element"
                    value={formData.fx}
                    onChange={setFx}
                />
            ),
        },
        {
            id: SPELL_FORM_TAB.aura,
            label: t('spellEditor.tabs.aura'),
            icon: <Radio />,
            content: (
                <SpellFxFields
                    only="aura"
                    value={formData.fx}
                    onChange={setFx}
                />
            ),
        },
        {
            id: SPELL_FORM_TAB.extra,
            label: t('spellEditor.tabs.extra'),
            icon: <Ellipsis />,
            content: (
                <SpellIconField
                    formData={formData}
                    setFormData={setFormData}
                />
            ),
        },
        {
            id: SPELL_FORM_TAB.lore,
            label: t('spellEditor.tabs.lore'),
            icon: <Scroll />,
            content: spellId ? (
                <SpellProfileEditor campaignId={campaignId} spellId={spellId} />
            ) : (
                <p className="text-sm text-hud-muted">
                    {t('spellEditor.profile.hint')}
                </p>
            ),
        },
    ];

    return (
        <HudForm
            id={submit.id}
            onSubmit={submit.onSubmit}
            tabs={tabs}
            error={submit.error}
            tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
        />
    );
}
