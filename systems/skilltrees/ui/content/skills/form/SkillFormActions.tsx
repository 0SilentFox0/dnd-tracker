import { useTranslations } from 'next-intl';

import { withAbilityErrors } from '@/components/abilities';
import { Button } from '@/components/ui/button';
import { useTranslator } from '@/lib/i18n/use-translator';

export function SkillFormActions({
    formId,
    isEdit,
    isSaving,
    abilities,
    onCancel,
}: {
    formId: string;
    isEdit: boolean;
    isSaving: boolean;
    abilities: { valid: boolean; errors: Parameters<typeof withAbilityErrors>[1] };
    onCancel: () => void;
}) {
    const t = useTranslations();

    const ta = useTranslator('abilities');

    return (
        <>
            <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isSaving}
            >
                {t('common.actions.cancel')}
            </Button>
            <Button
                type="submit"
                form={formId}
                disabled={isSaving || !abilities.valid}
            >
                {isSaving
                    ? isEdit
                        ? t('common.actions.saving')
                        : t('common.actions.creating')
                    : withAbilityErrors(
                          isEdit
                              ? t('skills.form.submitEdit')
                              : t('skills.form.submitCreate'),
                          abilities.errors,
                          ta
                      )}
            </Button>
        </>
    );
}
