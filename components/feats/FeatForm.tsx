'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { FeatBasicsTab } from './FeatBasicsTab';

import { AbilityFormActions, AbilityListEditor } from '@/components/abilities';
import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { FeatPreviewCard } from '@/components/feats/preview/FeatPreviewCard';
import {
    HudForm,
    HudFormPage,
    HudSection,
    type HudTab,
} from '@/components/hud/form';
import { systemUiOf } from '@/components/systems';
import { useCampaignSystemSelection } from '@/lib/hooks/campaigns';
import { useErrorTotals } from '@/lib/hooks/common';
import { useFeatForm } from '@/lib/hooks/feats';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import type { FeatEntry } from '@/types/content/feats';

const FORM_ID = 'feat-form';

type FeatFormTabId = 'basics' | 'abilities' | 'choices';

const featSlotsOf = (system: SystemSelection | undefined) =>
    system && systemUiOf(system.key, system.modules).hero?.FeatFormTabs;

function FeatBasics({
    campaignId,
    editor: { form, status },
}: {
    campaignId: string;
    editor: ReturnType<typeof useFeatForm>;
}) {
    const slots = featSlotsOf(useCampaignSystemSelection(campaignId));

    return (
        <FeatBasicsTab
            Fields={slots?.Prerequisite}
            form={form}
            advancement={status.advancement}
        />
    );
}

function FeatFormSide({
    campaignId,
    preview,
}: {
    campaignId: string;
    preview: FeatEntry;
}) {
    const tc = useTranslations('common');

    return (
        <>
            <HudSection title={tc('ui.previewTitle')}>
                <FeatPreviewCard feat={preview} />
            </HudSection>
            <SourceNotes
                campaignId={campaignId}
                kind="feats"
                targetId={preview.id}
            />
        </>
    );
}

export function FeatForm({
    campaignId,
    feat,
}: {
    campaignId: string;
    feat: FeatEntry;
}) {
    const t = useTranslations('feats');

    const tc = useTranslations('common');

    const { id, ...initial } = feat;

    const editor = useFeatForm(campaignId, id, initial);

    const { data, set } = editor.form;

    const Choices = featSlotsOf(
        useCampaignSystemSelection(campaignId)
    )?.Choices;

    const preview = useDeferredValue(
        useMemo<FeatEntry>(() => ({ id, ...data }), [id, data])
    );

    const [invalid, setInvalid] = useState({
        abilities: false,
        choices: false,
    });

    const { report } = useErrorTotals((_, total) =>
        editor.abilities.setErrors(total)
    );

    const track = (key: keyof typeof invalid) => (_: boolean, n: number) => {
        report(key, n);
        setInvalid((p) => (p[key] === n > 0 ? p : { ...p, [key]: n > 0 }));
    };

    const tabs: HudTab<FeatFormTabId>[] = [
        {
            id: 'basics',
            label: tc('tabs.basic'),
            content: <FeatBasics campaignId={campaignId} editor={editor} />,
        },
        {
            id: 'abilities',
            label: tc('tabs.abilities'),
            invalid: invalid.abilities,
            content: (
                <AbilityListEditor
                    campaignId={campaignId}
                    value={data.abilities}
                    onChange={(abilities) => set((p) => ({ ...p, abilities }))}
                    onValidityChange={track('abilities')}
                />
            ),
        },
        ...(Choices
            ? [
                  {
                      id: 'choices' as const,
                      label: tc('tabs.choices'),
                      invalid: invalid.choices,
                      content: (
                          <Choices
                              campaignId={campaignId}
                              form={editor.form}
                              onValidityChange={track('choices')}
                          />
                      ),
                  },
              ]
            : []),
    ];

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                title: t('form.editTitle'),
                aside: t('form.editAside'),
                back: {
                    href: `/campaigns/${campaignId}/dm/feats`,
                    label: tc('dmSections.feats'),
                },
            }}
            actions={
                <AbilityFormActions
                    formId={FORM_ID}
                    cancel={{ onClick: editor.actions.cancel }}
                    isSaving={editor.status.isSaving}
                    abilities={editor.abilities}
                    labels={{
                        submit: tc('actions.save'),
                        saving: tc('actions.saving'),
                        cancel: tc('actions.cancel'),
                    }}
                />
            }
            side={<FeatFormSide campaignId={campaignId} preview={preview} />}
        >
            <HudForm
                id={FORM_ID}
                onSubmit={editor.actions.submit}
                tabs={tabs}
                tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
                error={
                    editor.status.error
                        ? errorMessage(
                              editor.status.error,
                              tc('form.saveFailed')
                          )
                        : null
                }
            />
        </HudFormPage>
    );
}
