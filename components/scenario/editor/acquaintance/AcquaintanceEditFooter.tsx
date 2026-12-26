'use client';

import { useTranslations } from 'next-intl';

import { FORM_ID } from './acquaintance-fields';

import { Button } from '@/components/ui/button';

export function AcquaintanceEditFooter({
    onDelete,
    onCancel,
    canSave,
}: {
    onDelete(): void;
    onCancel(): void;
    canSave: boolean;
}) {
    const t = useTranslations('scenario.acquaintance');

    const tActions = useTranslations('common.actions');

    return (
        <>
            <Button type="button" variant="destructive" onClick={onDelete}>
                {t('delete')}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
                {tActions('cancel')}
            </Button>
            <Button type="submit" form={FORM_ID} disabled={!canSave}>
                {tActions('save')}
            </Button>
        </>
    );
}
