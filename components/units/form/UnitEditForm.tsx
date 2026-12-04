'use client';

import { useTranslations } from 'next-intl';

import { UnitFormBody, UnitFormPage } from './UnitFormPage';

import { LoadingState, QueryState } from '@/components/common/states';
import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { HudFormMenu } from '@/components/hud';
import { useHasSourceNotes } from '@/lib/hooks/compendium-import';
import { useUnitEditForm } from '@/lib/hooks/units';

export function UnitEditForm({
    campaignId: id,
    unitId,
}: {
    campaignId: string;
    unitId: string;
}) {
    const t = useTranslations('units.form');

    const tc = useTranslations('common');

    const editor = useUnitEditForm(id, unitId);

    const hasNotes = useHasSourceNotes(id, 'units', unitId);

    return (
        <UnitFormPage
            editor={editor}
            header={{
                title: t('editTitle', { name: editor.form.data.name ?? '' }),
                aside: t('editAside'),
                menu: (
                    <HudFormMenu
                        items={[
                            {
                                label: tc('actions.delete'),
                                tone: 'danger',
                                disabled: editor.status.isDeleting,
                                onSelect: () => void editor.actions.remove(),
                            },
                        ]}
                    />
                ),
            }}
            labels={{ submit: t('submitSave'), saving: tc('actions.saving') }}
            side={
                hasNotes ? (
                    <SourceNotes
                        campaignId={id}
                        kind="units"
                        targetId={unitId}
                    />
                ) : undefined
            }
        >
            <QueryState
                query={editor.query}
                loading={<LoadingState variant="form" label={t('loading')} />}
            >
                {(unit) => (
                    <UnitFormBody
                        campaignId={id}
                        editor={editor}
                        abilityIssues={unit.abilityIssues}
                        formKey={unitId}
                    />
                )}
            </QueryState>
        </UnitFormPage>
    );
}
