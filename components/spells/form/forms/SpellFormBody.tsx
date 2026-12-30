'use client';

import { type ComponentProps, useMemo } from 'react';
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
import { SpellExecutionField } from '../fields/SpellExecutionField';
import {
    SpellAppearanceField,
    SpellDescriptionField,
    SpellFormBasicFields,
    SpellIconField,
} from '../fields/SpellFormBasicFields';
import {
    SpellFormPowerFields,
    type SpellMagicSystem,
} from '../fields/SpellFormPowerFields';
import { SpellFxFields } from '../fields/SpellFxFields';
import type { SpellFormData } from '../spell-form-defaults';
import { SPELL_FORM_TAB, type SpellFormTabId } from '../spell-form-tabs';
import { SpellFormEffects } from './SpellFormEffects';
import { SpellProfileEditor } from './SpellProfileEditor';

import { AbilityEditorProvider } from '@/components/abilities/editor/editor-context';
import { HudForm, type HudTab } from '@/components/hud/form';
import { systemUiOf } from '@/components/systems';
import { useAbilityComposition } from '@/lib/hooks/abilities/useAbilityComposition';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useRuleSystem } from '@/lib/hooks/systems';
import { actionAmountShown } from '@/lib/utils/rules/action-budgets/amount-shown';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import {
    type LimitRules,
    systemLimitsOf,
} from '@/lib/utils/rules/systems/limits';
import { spellCastErrors } from '@/lib/utils/spells/editor/effect-errors';
import { isUtilitySpell } from '@/lib/utils/spells/model/execution';
import type { IdName } from '@/types/common';

export interface SpellFormBodyProps {
    campaignId: string;
    spellId?: string;
    form: {
        data: SpellFormData;
        set: (data: SpellFormData) => void;
        normalise: SpellMagicSystem['normalise'];
    };
    spellGroups: IdName[];
    submit: {
        id: string;
        onSubmit: (e: React.FormEvent) => void;
        error?: string | null;
    };
}

function SpellPowerTab({
    campaignId,
    ...fields
}: ComponentProps<typeof SpellFormPowerFields> & { campaignId: string }) {
    const { targeting, resolution } = fields.formData;

    const errorsByPath = useMemo(
        () => spellCastErrors({ targeting, resolution }),
        [targeting, resolution]
    );

    return (
        <AbilityEditorProvider value={{ campaignId, errorsByPath }}>
            <SpellFormPowerFields {...fields} />
        </AbilityEditorProvider>
    );
}

function SpellBasicTab({
    formData,
    setFormData,
    spellGroups,
    magic,
    rules,
}: ComponentProps<typeof SpellFormBasicFields> & {
    rules: Parameters<typeof actionAmountShown>[0] & LimitRules;
}) {
    const t = useTranslations();

    return (
        <div className="space-y-5">
            {formData.executionMode === 'manual' && (
                <p role="status">
                    {t('spellEditor.body.manualNotice')}
                </p>
            )}
            <SpellExecutionField
                formData={formData}
                setFormData={setFormData}
            />
            <SpellFormBasicFields
                formData={formData}
                setFormData={setFormData}
                spellGroups={spellGroups}
                magic={magic}
                limits={systemLimitsOf(rules)}
                priced={actionAmountShown(
                    rules,
                    formData.casting?.actionAmount
                )}
            />
        </div>
    );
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

    const rules = useCampaignRules(campaignId).data;

    const hasClasses = classesEnabled(rules);

    const { key, system } = useRuleSystem({ campaignId });

    const Fields = key && systemUiOf(key).SpellMagicFields;

    const magic =
        system?.magic.tested && Fields
            ? {
                  conditions: system.conditions?.catalog ?? [],
                  Fields,
                  normalise: form.normalise,
              }
            : undefined;

    const utility = isUtilitySpell(formData);

    const setFx = (fx: SpellFormData['fx']) => setFormData({ ...formData, fx });

    const fxFields = (only: ComponentProps<typeof SpellFxFields>['only']) => (
        <SpellFxFields only={only} value={formData.fx} onChange={setFx} />
    );

    const tabs: HudTab<SpellFormTabId>[] = [
        {
            id: SPELL_FORM_TAB.basic,
            label: t('spellEditor.tabs.basic'),
            icon: <BookOpen />,
            content: (
                <SpellBasicTab
                    formData={formData}
                    setFormData={setFormData}
                    spellGroups={spellGroups}
                    magic={!!magic}
                    rules={rules}
                />
            ),
        },
        {
            id: SPELL_FORM_TAB.roll,
            label: t('spellEditor.tabs.power'),
            icon: <Zap />,
            content: (
                <SpellPowerTab
                    campaignId={campaignId}
                    formData={formData}
                    setFormData={setFormData}
                    classesEnabled={hasClasses}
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
                    {fxFields('archetype')}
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
            content: fxFields('element'),
        },
        {
            id: SPELL_FORM_TAB.aura,
            label: t('spellEditor.tabs.aura'),
            icon: <Radio />,
            content: fxFields('aura'),
        },
        {
            id: SPELL_FORM_TAB.extra,
            label: t('spellEditor.tabs.extra'),
            icon: <Ellipsis />,
            content: (
                <SpellIconField formData={formData} setFormData={setFormData} />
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
