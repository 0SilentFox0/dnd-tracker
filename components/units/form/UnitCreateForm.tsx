'use client';

import { useTranslations } from 'next-intl';

import { UnitFormBody, UnitFormPage } from './UnitFormPage';

import { useUnitCreateForm } from '@/lib/hooks/units/form';

export function UnitCreateForm({ campaignId: id }: { campaignId: string }) {
    const t = useTranslations('units.form');

    const tc = useTranslations('common');

    const editor = useUnitCreateForm(id);

    return (
        <UnitFormPage
            editor={editor}
            header={{ title: t('newTitle') }}
            labels={{
                submit: t('submitCreate'),
                saving: tc('actions.creating'),
            }}
        >
            <UnitFormBody campaignId={id} editor={editor} />
        </UnitFormPage>
    );
}
