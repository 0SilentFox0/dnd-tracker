'use client';

import { useTranslations } from 'next-intl';

import { AbilityFormActions } from '@/components/abilities';
import { useClassForm } from '@/systems/d20/hooks/classes/useClassForm';

export function ClassFormActions({
    formId,
    editor,
}: {
    formId: string;
    editor: ReturnType<typeof useClassForm>;
}) {
    const t = useTranslations();

    return (
        <AbilityFormActions
            formId={formId}
            cancel={{ onClick: editor.actions.cancel }}
            isSaving={editor.status.isSaving}
            abilities={editor.abilities}
            labels={{
                submit: t('common.actions.save'),
                saving: t('common.actions.saving'),
                cancel: t('common.actions.cancel'),
            }}
        />
    );
}
