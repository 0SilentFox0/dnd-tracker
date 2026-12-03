'use client';

import { useTranslations } from 'next-intl';

import {
    ARTIFACT_SET_FORM_TAB,
    type ArtifactSetFormTabId,
} from './artifact-set-form-tabs';
import { ArtifactSetBasicTab } from './ArtifactSetBasicTab';
import { ArtifactSetFormActions, FORM_ID } from './ArtifactSetFormActions';
import { ArtifactSetMembersPicker } from './ArtifactSetMembersPicker';

import { AbilityListEditor } from '@/components/abilities';
import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudFormMenu } from '@/components/hud';
import { HudForm, HudFormPage, type HudTab } from '@/components/hud/form';
import { useHasSourceNotes } from '@/lib/hooks/compendium-import';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';
import {
    type ArtifactSetFormInitial,
    useArtifactSetForm,
} from '@/systems/artifactsets/hooks';

export interface ArtifactSetFormProps {
    campaignId: string;
    setId?: string;
    initial?: ArtifactSetFormInitial & { abilityIssues?: ConversionIssue[] };
}

export function ArtifactSetForm({
    campaignId,
    setId,
    initial = {},
}: ArtifactSetFormProps) {
    const t = useTranslations('artifacts.sets.form');

    const ts = useTranslations('artifacts.sets');

    const listHref = `/campaigns/${campaignId}/dm/system/artifact-sets`;

    const tCommon = useTranslations('common');

    const editor = useArtifactSetForm({ campaignId, setId, initial });

    const abilityIssues = initial.abilityIssues ?? [];

    const { data, set } = editor.form;

    const tabs: HudTab<ArtifactSetFormTabId>[] = [
        {
            id: ARTIFACT_SET_FORM_TAB.basic,
            label: tCommon('tabs.basic'),
            content: (
                <ArtifactSetBasicTab form={editor.form} />
            ),
        },
        {
            id: ARTIFACT_SET_FORM_TAB.members,
            label: t('tabs.members'),
            content: (
                <ArtifactSetMembersPicker
                    artifacts={editor.members.selectable}
                    selectedIds={editor.members.selectedIds}
                    onToggle={editor.members.toggle}
                />
            ),
        },
        {
            id: ARTIFACT_SET_FORM_TAB.abilities,
            label: tCommon('tabs.abilities'),
            invalid: editor.abilities.errors > 0 || abilityIssues.length > 0,
            content: (
                <AbilityListEditor
                    campaignId={campaignId}
                    value={data.abilities}
                    onChange={(a) => set('abilities', a)}
                    issues={abilityIssues}
                    onValidityChange={editor.abilities.onValidityChange}
                />
            ),
        },
    ];

    const hasNotes = useHasSourceNotes(campaignId, 'artifact-sets', setId);

    return (
        <HudFormPage
            width="wide"
            header={{
                title: setId ? ts('edit.title') : ts('new.title'),
                aside: setId ? initial.name : ts('new.aside'),
                back: {
                    href: listHref,
                    label: tCommon('dmSections.artifact-sets'),
                },
                menu: setId ? (
                    <HudFormMenu
                        items={[
                            {
                                label: t('delete'),
                                tone: 'danger',
                                disabled: editor.status.isBusy,
                                onSelect: () => void editor.actions.remove(),
                            },
                        ]}
                    />
                ) : undefined,
            }}
            actions={
                <ArtifactSetFormActions
                    listHref={listHref}
                    setId={setId}
                    editor={editor}
                />
            }
            side={
                setId && hasNotes ? (
                    <SourceNotes
                        campaignId={campaignId}
                        kind="artifact-sets"
                        targetId={setId}
                    />
                ) : undefined
            }
        >
            <HudForm
                id={FORM_ID}
                onSubmit={editor.actions.submit}
                error={editor.status.error}
                tabs={tabs}
                tabStyles={{ variant: 'rail' }}
            />
        </HudFormPage>
    );
}
