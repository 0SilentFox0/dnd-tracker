'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { AbilityFormActions } from '@/components/abilities';
import { HudForm, HudFormPage, HudSection } from '@/components/hud/form';
import { UnitPreviewCard } from '@/components/units/form/preview/UnitPreviewCard';
import { unitFormTabs } from '@/components/units/form/UnitFormFields';
import type { UnitFormFieldsState } from '@/lib/hooks/units/form';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { ConversionIssue } from '@/lib/utils/abilities/schema';

const FORM_ID = 'unit-form';

interface UnitFormEditor extends UnitFormFieldsState {
    actions: { submit: (e: React.FormEvent) => void };
    status: { isSaving: boolean; error: Error | null };
    hrefs: { view: string; list: string };
}

interface UnitFormPageProps {
    editor: UnitFormEditor;
    header: { title: string };
    labels: { submit: string; saving: string };
    trailing?: ReactNode;
    side?: ReactNode;
    children: ReactNode;
}

export function UnitFormPage({
    editor,
    header,
    labels,
    trailing,
    side,
    children,
}: UnitFormPageProps) {
    const tc = useTranslations('common');

    return (
        <HudFormPage
            width="wide"
            options={{ flat: true }}
            header={{
                ...header,
                back: {
                    href: editor.hrefs.view,
                    label:
                        editor.hrefs.view === editor.hrefs.list
                            ? tc('dmSections.units')
                            : editor.form.data.name || tc('dmSections.units'),
                },
            }}
            actions={
                <AbilityFormActions
                    formId={FORM_ID}
                    isSaving={editor.status.isSaving}
                    abilities={editor.abilities}
                    labels={labels}
                    trailing={trailing}
                />
            }
            side={
                <>
                    <HudSection title={tc('ui.previewTitle')}>
                        <UnitPreviewCard
                            data={editor.form.data}
                            system={editor.options.systemDef}
                        />
                    </HudSection>
                    {side}
                </>
            }
        >
            {children}
        </HudFormPage>
    );
}

export function UnitFormBody({
    campaignId,
    editor,
    abilityIssues,
    formKey,
    unitId,
}: {
    campaignId: string;
    unitId?: string;
    editor: UnitFormEditor;
    abilityIssues?: ConversionIssue[];
    formKey?: string;
}) {
    const t = useTranslations('units.form');

    const tr = useTranslator();

    return (
        <HudForm
            key={formKey}
            id={FORM_ID}
            onSubmit={editor.actions.submit}
            tabs={unitFormTabs({
                campaignId,
                unitId,
                editor,
                abilityIssues,
                t: tr,
            })}
            tabStyles={{ variant: 'rail', content: 'hud-form-panel' }}
            error={
                editor.status.error
                    ? editor.status.error.message || t('error')
                    : null
            }
        />
    );
}
