'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/utils/common/error-message';

export function ProfileFooter({
    showInvalid,
    error,
    canSave,
    pending,
    saved,
    onSave,
}: {
    showInvalid: boolean;
    error: unknown;
    canSave: boolean;
    pending: boolean;
    saved: boolean;
    onSave(): void;
}) {
    const t = useTranslations('wfrpCreation.editor');

    return (
        <>
            {showInvalid && (
                <p role="alert" className="text-sm text-destructive">
                    {t('errors.invalid')}
                </p>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {errorMessage(error, t('saveFailed'))}
                </p>
            )}
            <div className="flex items-center gap-3">
                <Button
                    type="button"
                    onClick={onSave}
                    disabled={!canSave || pending}
                >
                    {pending ? t('saving') : t('save')}
                </Button>
                {saved && (
                    <span role="status" className="text-sm text-hud-muted">
                        {t('saved')}
                    </span>
                )}
            </div>
        </>
    );
}
