'use client';

import { useDeferredValue, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { RACE_FORM_TAB } from './race-form-tabs';
import { useRaceFormTabs } from './useRaceFormTabs';

import { AbilityFormActions } from '@/components/abilities';
import { FormPreviewPanel } from '@/components/common/shell/FormPreviewPanel';
import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudForm, HudFormPage } from '@/components/hud/form';
import { RaceCard } from '@/components/races/RaceCard';
import { systemUiOf } from '@/components/systems';
import { useRaceForm } from '@/lib/hooks/races';
import { useRuleSystem } from '@/lib/hooks/systems';
import { errorMessage } from '@/lib/utils/common/error-message';
import { getInitialRaceFormData } from '@/lib/utils/races/race-form';
import { toRacePreview } from '@/lib/utils/races/reference-preview';
import type { Race } from '@/types/races';

const FORM_ID = 'race-form';

interface RaceEditFormProps {
    campaignId: string;
    race: Race;
}

export function RaceEditForm({ campaignId, race }: RaceEditFormProps) {
    const t = useTranslations('races');

    const tc = useTranslations('common');

    const { key } = useRuleSystem({ campaignId });

    const ProfileEditor = key && systemUiOf(key).RaceProfileEditor;

    const editor = useRaceForm(
        campaignId,
        race.id,
        getInitialRaceFormData(race)
    );

    const preview = useDeferredValue(
        useMemo(
            () => toRacePreview(race, editor.form.data),
            [race, editor.form.data]
        )
    );

    const tabs = useRaceFormTabs({
        campaignId,
        form: editor.form,
        abilityIssues: race.abilityIssues,
        onAbilitiesValidityChange: editor.abilities.onValidityChange,
    }).map((tab) =>
        tab.id === RACE_FORM_TAB.basic && ProfileEditor
            ? {
                  ...tab,
                  content: (
                      <div className="space-y-6">
                          {tab.content}
                          <ProfileEditor
                              campaignId={campaignId}
                              raceId={race.id}
                          />
                      </div>
                  ),
              }
            : tab
    );

    return (
        <HudFormPage
            width="wide"
            header={{
                title: t('edit.title'),
                aside: t('edit.aside'),
                back: {
                    href: `/campaigns/${campaignId}/dm/races`,
                    label: tc('dmSections.races'),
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
            side={
                <>
                    <FormPreviewPanel>
                        <RaceCard
                            race={preview}
                            campaignId={campaignId}
                            canEdit={false}
                        />
                    </FormPreviewPanel>
                    <SourceNotes
                        campaignId={campaignId}
                        kind="races"
                        targetId={race.id}
                    />
                </>
            }
        >
            <HudForm
                id={FORM_ID}
                onSubmit={editor.actions.submit}
                tabs={tabs}
                tabStyles={{ variant: 'rail' }}
                error={
                    editor.status.error != null
                        ? errorMessage(editor.status.error, t('edit.error'))
                        : null
                }
            />
        </HudFormPage>
    );
}
