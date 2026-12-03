'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

export function CritChoiceFooter({
    isSubmitting,
    complete,
    onCancel,
    onRandomAll,
}: {
    isSubmitting: boolean;
    complete: boolean;
    onCancel: () => void;
    onRandomAll: () => void;
}) {
    const t = useTranslations('battle.critChoice');

    return (
        <>
            <Button variant="ghost" disabled={isSubmitting} onClick={onCancel}>
                {t('cancelAction')}
            </Button>
            <Button
                variant="outline"
                disabled={isSubmitting}
                onClick={onRandomAll}
            >
                {t('randomAll')}
            </Button>
            <Button
                type="submit"
                form="crit-choice-form"
                disabled={!complete || isSubmitting}
            >
                {t('confirm')}
            </Button>
        </>
    );
}
