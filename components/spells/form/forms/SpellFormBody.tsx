'use client';

import { useTranslations } from 'next-intl';

import { SpellComponentsFields } from '../fields/SpellComponentsFields';
import { SpellFormBasicFields } from '../fields/SpellFormBasicFields';
import { SpellFormPowerFields } from '../fields/SpellFormPowerFields';
import type { SpellFormData } from '../spell-form-defaults';
import { SPELL_FORM_TAB, type SpellFormTabId } from '../spell-form-tabs';
import { SpellFormEffects } from './SpellFormEffects';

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

    const tabs: HudTab<SpellFormTabId>[] = [
        {
            id: SPELL_FORM_TAB.basic,
            label: t('spellEditor.tabs.basic'),
            content: (
                <>
                    <SpellFormBasicFields
                        formData={formData}
                        setFormData={setFormData}
                        spellGroups={spellGroups}
                        magic={!!magic}
                    />
                    <SpellComponentsFields
                        formData={formData}
                        setFormData={setFormData}
                    />
                </>
            ),
        },
        {
            id: SPELL_FORM_TAB.roll,
            label: t('spellEditor.tabs.power'),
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
                      content: (
                          <div className="space-y-4">
                              <SpellFormEffects
                                  campaignId={campaignId}
                                  formData={formData}
                                  setFormData={setFormData}
                              />
                          </div>
                      ),
                  },
              ]),
    ];

    return (
        <>
            <div data-notice>
                {formData.executionMode === 'manual' && (
                    <p role="status">{t('spellEditor.body.manualNotice')}</p>
                )}
                <div className="hud-form-panel mb-4">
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
            </div>
            <HudForm
                id={submit.id}
                onSubmit={submit.onSubmit}
                tabs={tabs}
                error={submit.error}
                tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
            />
        </>
    );
}
