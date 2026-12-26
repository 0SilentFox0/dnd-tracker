'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import {
    ARTIFACT_FORM_TAB,
    type ArtifactFormTabId,
} from './artifact-form-tabs';
import { ArtifactArmorFields } from './ArtifactArmorFields';
import { ArtifactItemFields } from './ArtifactItemFields';
import { ArtifactPreviewCard } from './ArtifactPreviewCard';
import {
    type ArtifactFields,
    ArtifactStorySections,
} from './ArtifactStorySections';
import { ArtifactWeaponFields } from './ArtifactWeaponFields';

import { AbilityFormActions, AbilityListEditor } from '@/components/abilities';
import { HudFormMenu } from '@/components/hud';
import {
    HudForm,
    HudFormPage,
    HudSection,
    type HudTab,
} from '@/components/hud/form';
import { systemUiOf } from '@/components/systems';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import {
    ARTIFACT_RARITY_VALUES,
    ARTIFACT_SLOT_VALUES,
    ArtifactSlot,
} from '@/lib/constants/artifacts';
import { useArtifactForm } from '@/lib/hooks/artifacts/form';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { ArmorStats } from '@/lib/utils/artifacts/armor-stats';
import type { ArtifactFormSubmitPayload } from '@/lib/utils/artifacts/artifact-form';
import { toArtifactReferencePreview } from '@/lib/utils/artifacts/reference-preview';
import { isWeaponSlot } from '@/lib/utils/artifacts/weapon-slot';
import type { WeaponStats } from '@/lib/utils/artifacts/weapon-stats';
import type { ItemStats } from '@/lib/utils/items/item-stats';
import { classesEnabled } from '@/lib/utils/rules/classes-enabled';
import type { ArtifactSetOption } from '@/types/artifacts';
import type { IdName } from '@/types/common';

export type { ArtifactFormSubmitPayload };

const FORM_ID = 'artifact-form';

export interface ArtifactFormInitial {
    name: string;
    description: string;
    rarity: string;
    slot: string;
    icon: string;
    setId: string | null;
    abilities: Ability[];
    abilityIssues: ConversionIssue[];
    weapon?: WeaponStats;
    armor?: ArmorStats | null;
    item?: ItemStats | null;
    systemStats?: unknown;
}

export interface ArtifactFormProps {
    campaignId: string;
    artifactSets: ArtifactSetOption[];
    initial: ArtifactFormInitial;
    mode: 'create' | 'edit';
    labels: {
        title: string;
        description?: string;
        submit: string;
        saving: string;
        iconHint: React.ReactNode;
    };
    actions: {
        onSubmit: Parameters<typeof useArtifactForm>[0]['onSubmit'];
        onDelete?: () => Promise<void>;
        cancelHref: string;
    };
    side?: React.ReactNode;
}

function IdentitySection({
    form: { data, set },
    sets,
}: {
    form: ArtifactFields;
    /** Undefined: the composition has no item sets */
    sets?: IdName[];
}) {
    const t = useTranslations('artifacts');

    return (
        <HudSection title={t('form.sections.identity')}>
            <div className="ds-fields">
                <LabeledInput
                    id="artifact-name"
                    label={t('form.name')}
                    value={data.name}
                    onChange={(e) => set('name', e.target.value)}
                    placeholder={t('form.namePlaceholder')}
                    required
                />
                <div className="space-y-2">
                    <Label htmlFor="artifact-rarity">{t('form.rarity')}</Label>
                    <SelectField
                        id="artifact-rarity"
                        value={data.rarity}
                        onValueChange={(v) => set('rarity', v)}
                        placeholder={t('form.rarityPlaceholder')}
                        options={ARTIFACT_RARITY_VALUES.map((value) => ({
                            value,
                            label: t(`rarity.${value}`),
                        }))}
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="artifact-slot">{t('form.slot')}</Label>
                    <SelectField
                        id="artifact-slot"
                        value={data.slot}
                        onValueChange={(v) => set('slot', v)}
                        placeholder={t('form.slotPlaceholder')}
                        options={ARTIFACT_SLOT_VALUES.map((value) => ({
                            value,
                            label: t(`slots.${value}`),
                        }))}
                    />
                </div>
                {sets && (
                    <div className="space-y-2">
                        <Label htmlFor="artifact-set">{t('form.set')}</Label>
                        <SelectField
                            id="artifact-set"
                            value={data.setId || ''}
                            onValueChange={(value) =>
                                set('setId', value || null)
                            }
                            placeholder={t('form.noSet')}
                            options={sets.map(({ id, name }) => ({
                                value: id,
                                label: name,
                            }))}
                            allowNone
                            noneLabel={t('form.noSet')}
                        />
                    </div>
                )}
            </div>
        </HudSection>
    );
}

const gearTabs = (
    { data, set }: ArtifactFields,
    { hasWeapon, hasArmor }: { hasWeapon: boolean; hasArmor: boolean },
    labels: { weapon: string; armor: string }
): HudTab<ArtifactFormTabId>[] => [
    ...(hasWeapon
        ? [
              {
                  id: ARTIFACT_FORM_TAB.weapon,
                  label: labels.weapon,
                  content: (
                      <ArtifactWeaponFields
                          value={data.weapon}
                          onChange={(w) => set('weapon', w)}
                          bonusOnly={!!data.item?.property}
                      />
                  ),
              },
          ]
        : []),
    ...(hasArmor
        ? [
              {
                  id: ARTIFACT_FORM_TAB.armor,
                  label: labels.armor,
                  content: (
                      <ArtifactArmorFields
                          value={data.armor ?? null}
                          onChange={(a) => set('armor', a)}
                      />
                  ),
              },
          ]
        : []),
];

export function ArtifactForm({
    campaignId,
    artifactSets,
    initial,
    mode,
    labels,
    actions,
    side,
}: ArtifactFormProps) {
    const t = useTranslations();

    const { cancelHref, ...handlers } = actions;

    const editor = useArtifactForm({ initial, mode, ...handlers });

    const { data, set } = editor.form;

    const [tab, setTab] = useState<ArtifactFormTabId>(ARTIFACT_FORM_TAB.basic);

    const preview = useDeferredValue(
        useMemo(
            () =>
                toArtifactReferencePreview(data, {
                    setName:
                        artifactSets.find((x) => x.id === data.setId)?.name ??
                        null,
                }),
            [data, artifactSets]
        )
    );

    const rules = useCampaignRules(campaignId).data;

    const ui = rules
        ? systemUiOf(rules.system.key, rules.system.modules)
        : undefined;

    const parts = ui?.formParts;

    const StatsEditor = ui?.ArtifactStatsEditor;

    const hasWeapon = !!parts?.artifactWeapon && isWeaponSlot(data.slot);

    const [statsValid, setStatsValid] = useState(true);

    const hasClasses = classesEnabled(rules);

    const itemsEnabled = !!rules?.items?.enabled;

    const hasArmor =
        !!parts?.artifactArmor &&
        hasClasses &&
        data.slot === ArtifactSlot.ARMOR &&
        !data.item?.property;

    // numbers of another system's editor stay stored, but no attack or armour comes of them
    const UnreadGear = ui?.ArtifactUnreadGear;

    const unreadGear =
        !data.systemStats &&
        ((!parts?.artifactWeapon && Object.keys(data.weapon).length > 0) ||
            (!parts?.artifactArmor && !!data.armor));

    const tabMissing = (id: ArtifactFormTabId) =>
        (id === ARTIFACT_FORM_TAB.weapon && !hasWeapon) ||
        (id === ARTIFACT_FORM_TAB.armor && !hasArmor);

    if (tabMissing(tab)) setTab(ARTIFACT_FORM_TAB.basic);

    const activeTab = tabMissing(tab) ? ARTIFACT_FORM_TAB.basic : tab;

    const tabs: HudTab<ArtifactFormTabId>[] = [
        {
            id: ARTIFACT_FORM_TAB.basic,
            label: t('common.tabs.basic'),
            content: (
                <div className="space-y-5">
                    {unreadGear && UnreadGear && <UnreadGear />}
                    <IdentitySection
                        form={editor.form}
                        sets={ui?.itemGroups && artifactSets}
                    />
                    <ArtifactStorySections
                        form={editor.form}
                        iconHint={labels.iconHint}
                    />
                </div>
            ),
        },
        ...gearTabs(
            editor.form,
            { hasWeapon, hasArmor },
            {
                weapon: t('artifacts.form.tabs.weapon'),
                armor: t('artifacts.form.tabs.armor'),
            }
        ),
        {
            id: ARTIFACT_FORM_TAB.item,
            label: t('artifacts.form.tabs.item'),
            content: (
                <ArtifactItemFields
                    campaignId={campaignId}
                    name={data.name}
                    slot={data.slot}
                    value={data.item}
                    onChange={(item) => set('item', item)}
                    itemsEnabled={itemsEnabled}
                    withProperty={!!parts?.artifactProperty}
                />
            ),
        },
        ...(StatsEditor
            ? [
                  {
                      id: ARTIFACT_FORM_TAB.stats,
                      label: t('artifacts.form.tabs.stats'),
                      invalid: !statsValid,
                      content: (
                          <StatsEditor
                              value={data.systemStats}
                              slot={data.slot}
                              onChange={(v) => set('systemStats', v)}
                              onValidityChange={setStatsValid}
                          />
                      ),
                  },
              ]
            : []),
        {
            id: ARTIFACT_FORM_TAB.abilities,
            label: t('common.tabs.abilities'),
            invalid:
                editor.abilities.errors > 0 || initial.abilityIssues.length > 0,
            content: (
                <AbilityListEditor
                    campaignId={campaignId}
                    itemCharges={
                        !!data.item?.charges || !!data.item?.consumable
                    }
                    value={data.abilities}
                    onChange={(a) => set('abilities', a)}
                    issues={initial.abilityIssues}
                    onValidityChange={editor.abilities.onValidityChange}
                />
            ),
        },
    ];

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: labels.title,
                aside: labels.description,
                back: {
                    href: cancelHref,
                    label: t('common.dmSections.artifacts'),
                },
                menu: actions.onDelete && (
                    <HudFormMenu
                        items={[
                            {
                                label: t('common.actions.delete'),
                                tone: 'danger',
                                disabled: editor.status.isBusy,
                                onSelect: () => void editor.actions.remove(),
                            },
                        ]}
                    />
                ),
            }}
            actions={
                <AbilityFormActions
                    formId={FORM_ID}
                    cancel={{ href: cancelHref }}
                    isSaving={editor.status.isBusy}
                    abilities={{
                        valid: editor.abilities.valid && statsValid,
                        errors: editor.abilities.errors,
                    }}
                    labels={{
                        submit: labels.submit,
                        saving: labels.saving,
                        cancel: t('common.actions.cancel'),
                    }}
                />
            }
            side={
                <>
                    <HudSection title={t('common.ui.previewTitle')}>
                        <ArtifactPreviewCard item={preview} />
                    </HudSection>
                    {side}
                </>
            }
        >
            <HudForm
                id={FORM_ID}
                onSubmit={editor.actions.submit}
                error={editor.status.error}
                tabs={tabs}
                tab={activeTab}
                onTabChange={setTab}
                tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
            />
        </HudFormPage>
    );
}
