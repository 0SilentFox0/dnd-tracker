'use client';

import { useTranslations } from 'next-intl';

import { FormError, useFormErrors } from '@/components/auth/AuthParts';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/button';
import { SaveButton } from '@/components/ui/save-button';
import { PASSWORD_MIN_LENGTH } from '@/lib/constants/platform/auth';
import type { SaveStatus } from '@/lib/hooks/common';
import {
    newPasswordSchema,
    type NewPasswordValues,
} from '@/lib/schemas/account/auth';

interface NewPasswordFormProps {
    pending: boolean;
    status?: SaveStatus;
    error: string | null;
    submitLabel: string;
    onSubmit: (values: NewPasswordValues) => void;
}

export function NewPasswordForm({
    pending,
    status,
    error,
    submitLabel,
    onSubmit,
}: NewPasswordFormProps) {
    const t = useTranslations('auth');

    const tRoot = useTranslations();

    const { errors, read } = useFormErrors();

    return (
        <form
            noValidate
            onSubmit={(e) => {
                const values = read(newPasswordSchema, e);

                if (values) onSubmit(values);
            }}
            className="space-y-3"
        >
            <PasswordInput
                label={t('newPassword.label')}
                name="password"
                autoComplete="new-password"
                error={errors.password}
                description={
                    errors.password
                        ? undefined
                        : tRoot('validation.minLength', {
                              minimum: PASSWORD_MIN_LENGTH,
                          })
                }
            />
            <PasswordInput
                label={t('common.confirmPassword')}
                name="confirm"
                autoComplete="new-password"
                error={errors.confirm}
            />
            <FormError message={error} />
            {status ? (
                <SaveButton
                    type="submit"
                    className="w-full"
                    size="lg"
                    status={status}
                    label={submitLabel}
                />
            ) : (
                <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={pending}
                >
                    {pending ? tRoot('common.actions.saving') : submitLabel}
                </Button>
            )}
        </form>
    );
}
