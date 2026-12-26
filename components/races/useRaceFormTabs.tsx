'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { RACE_FORM_TAB, type RaceFormTabId } from './race-form-tabs';
import { RaceEditFormStatModifiers } from './RaceEditFormStatModifiers';

import { AbilityListEditor } from '@/components/abilities';
import { ColorField } from '@/components/common/fields/ColorField';
import { ImageUpload } from '@/components/common/fields/ImageUpload';
import { HudSection, type HudTab } from '@/components/hud/form';
import { systemUiOf } from '@/components/systems';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCampaignSystemSelection } from '@/lib/hooks/campaigns';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';
import type { RaceFormData } from '@/types/races';

export interface RaceFormTabsInput {
    campaignId: string;
    form: {
        data: RaceFormData;
        set: React.Dispatch<React.SetStateAction<RaceFormData>>;
    };
    compact?: boolean;
    abilityIssues?: ConversionIssue[];
    onAbilitiesValidityChange?: (ok: boolean, errorCount: number) => void;
}

export function useRaceFormTabs({
    campaignId,
    form,
    compact = false,
    abilityIssues,
    onAbilitiesValidityChange,
}: RaceFormTabsInput): HudTab<RaceFormTabId>[] {
    const { data: formData, set: setFormData } = form;

    const t = useTranslations('races');

    const tc = useTranslations('common');

    const system = useCampaignSystemSelection(campaignId);

    const ui = system && systemUiOf(system.key, system.modules);

    const parts = ui?.hero?.RaceFormTabs;

    const modifiers = !!ui?.formParts?.raceAbilityModifiers;

    const [abilityErrors, setAbilityErrors] = useState(0);

    const [choiceErrors, setChoiceErrors] = useState(0);

    const handleAbilitiesValidity = (ok: boolean, errorCount: number) => {
        setAbilityErrors(errorCount);
        onAbilitiesValidityChange?.(ok, errorCount);
    };

    const identityFields = (
        <>
            <div className="space-y-2">
                <Label htmlFor="name">
                    {compact ? t('form.nameRequired') : t('form.name')}
                </Label>
                <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) =>
                        setFormData((prev) => ({
                            ...prev,
                            name: e.target.value,
                        }))
                    }
                    required
                    placeholder={
                        compact ? t('form.namePlaceholder') : undefined
                    }
                />
            </div>

            <ImageUpload
                value={formData.icon ?? ''}
                onChange={(v) => setFormData((prev) => ({ ...prev, icon: v }))}
                label={t('form.icon')}
                fallbackText={formData.name}
                allowFile={false}
            />

            <ColorField
                id="race-color"
                label={t('form.color')}
                value={formData.color ?? ''}
                onChange={(color) =>
                    setFormData((prev) => ({ ...prev, color }))
                }
                description={t('form.colorDescription')}
            />
        </>
    );

    const passiveField = (
        <div className="ds-span space-y-2">
            <Label htmlFor="passiveDescription">
                {t('form.passiveDescription')}
            </Label>
            <Textarea
                id="passiveDescription"
                value={formData.passiveAbility?.description || ''}
                onChange={(e) =>
                    setFormData((prev) => ({
                        ...prev,
                        passiveAbility: {
                            ...prev.passiveAbility,
                            description: e.target.value,
                            statImprovements:
                                prev.passiveAbility?.statImprovements || '',
                            statModifiers:
                                prev.passiveAbility?.statModifiers || {},
                        },
                    }))
                }
                placeholder={t('form.passivePlaceholder')}
                rows={3}
            />
        </div>
    );

    const tabs: HudTab<RaceFormTabId>[] = [
        {
            id: RACE_FORM_TAB.basic,
            label: tc('tabs.basic'),
            content: compact ? (
                <div className="ds-fields">
                    {identityFields}
                    {passiveField}
                </div>
            ) : (
                <>
                    <HudSection title={t('form.sections.identity')}>
                        <div className="ds-fields">{identityFields}</div>
                    </HudSection>
                    <HudSection title={t('form.sections.passive')}>
                        <div className="ds-fields">{passiveField}</div>
                    </HudSection>
                </>
            ),
        },
        ...(modifiers || parts?.Stats
            ? [
                  {
                      id: RACE_FORM_TAB.stats,
                      label: t('form.tabs.stats'),
                      content: (
                          <div className="space-y-4">
                              {modifiers && (
                                  <HudSection
                                      title={t('form.statModifiersTitle')}
                                      className="space-y-2"
                                      panel
                                  >
                                      <p className="text-xs text-muted-foreground">
                                          {t('form.statModifiersHint')}
                                      </p>
                                      <RaceEditFormStatModifiers
                                          formData={formData}
                                          setFormData={setFormData}
                                      />
                                  </HudSection>
                              )}

                              {parts?.Stats && (
                                  <parts.Stats
                                      campaignId={campaignId}
                                      form={form}
                                  />
                              )}
                          </div>
                      ),
                  },
              ]
            : []),
        {
            id: RACE_FORM_TAB.abilities,
            label: tc('tabs.abilities'),
            invalid: (abilityIssues?.length ?? 0) > 0 || abilityErrors > 0,
            content: (
                <AbilityListEditor
                    campaignId={campaignId}
                    value={formData.abilities}
                    onChange={(abilities) =>
                        setFormData((prev) => ({ ...prev, abilities }))
                    }
                    issues={abilityIssues}
                    onValidityChange={handleAbilitiesValidity}
                />
            ),
        },
        ...(parts?.Choices && !compact
            ? [
                  {
                      id: RACE_FORM_TAB.choices,
                      label: t('form.tabs.choices'),
                      invalid: choiceErrors > 0,
                      content: (
                          <parts.Choices
                              campaignId={campaignId}
                              form={form}
                              onValidityChange={(ok, n) => {
                                  setChoiceErrors(n);
                                  onAbilitiesValidityChange?.(
                                      ok && abilityErrors === 0,
                                      abilityErrors + n
                                  );
                              }}
                          />
                      ),
                  },
              ]
            : []),
    ];

    return tabs;
}
