'use client';

import { useTranslations } from 'next-intl';

import { withAbilityErrors } from '@/components/abilities';
import { Button } from '@/components/ui/button';
import { useClassForm } from '@/lib/hooks/classes';
import { useTranslator } from '@/lib/i18n/use-translator';

export function ClassFormActions({
    formId,
    editor,
}: {
    formId: string;
    editor: ReturnType<typeof useClassForm>;
}) {
    const t = useTranslations();

    const ta = useTranslator('abilities');

    return (
        <>
            <Button
                type="button"
                variant="outline"
                onClick={editor.actions.cancel}
            >
                {t('common.actions.cancel')}
            </Button>
            <Button
                type="submit"
                form={formId}
                disabled={editor.status.isSaving || !editor.abilities.valid}
            >
                {editor.status.isSaving
                    ? t('common.actions.saving')
                    : withAbilityErrors(
                          t('common.actions.save'),
                          editor.abilities.errors,
                          ta
                      )}
            </Button>
        </>
    );
}
