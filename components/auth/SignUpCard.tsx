'use client';

import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { AuthCard } from '@/components/auth/AuthCard';
import {
    AuthDivider,
    AuthLink,
    CheckEmailNotice,
    FormError,
    GoogleAuthButton,
    ResendConfirmation,
    useFormErrors,
} from '@/components/auth/AuthParts';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { LabeledInput } from '@/components/ui/labeled-input';
import { PASSWORD_MIN_LENGTH } from '@/lib/constants/platform/auth';
import { LEGAL_PATH } from '@/lib/constants/platform/site';
import {
    useAuthUrlError,
    useEmailSignUp,
    useRedirectIfSignedIn,
} from '@/lib/hooks/auth';
import type { Locale } from '@/lib/i18n/config';
import { signUpSchema } from '@/lib/schemas/account/auth';
import { authPathWithNext } from '@/lib/utils/auth';

export function SignUpCard() {
    const t = useTranslations('auth');

    const locale = useLocale() as Locale;

    const tRoot = useTranslations();

    useRedirectIfSignedIn();

    const urlError = useAuthUrlError();

    const next = useSearchParams().get('next');

    const { pending, error, sentTo, signUp, reset } = useEmailSignUp();

    const { errors, read } = useFormErrors();

    if (sentTo) {
        return (
            <AuthCard
                title={t('signUp.checkTitle')}
                description={t('signUp.checkDescription')}
            >
                <CheckEmailNotice email={sentTo}>
                    <p className="text-hud-muted">{t('signUp.existingNote')}</p>
                    <ResendConfirmation email={sentTo} />
                    <div className="flex justify-between text-sm">
                        <HudButton
                            type="button"
                            onClick={reset}
                            className="text-[var(--ld-gold)] hover:text-hud-ink"
                        >
                            {t('signUp.changeEmail')}
                        </HudButton>
                        <AuthLink href={authPathWithNext('/sign-in', next)}>
                            {t('common.backToSignIn')}
                        </AuthLink>
                    </div>
                </CheckEmailNotice>
            </AuthCard>
        );
    }

    return (
        <AuthCard
            title={t('signUp.title')}
            description={t('signUp.description')}
            error={urlError}
            footer={
                <p className="text-center text-sm text-hud-muted">
                    {t('signUp.haveAccount')}{' '}
                    <AuthLink href={authPathWithNext('/sign-in', next)}>
                        {t('signUp.signInLink')}
                    </AuthLink>
                </p>
            }
        >
            <GoogleAuthButton label={t('signUp.google')} />
            <AuthDivider />
            <form
                noValidate
                className="space-y-3"
                onSubmit={(e) => {
                    const values = read(signUpSchema, e);

                    if (values) void signUp(values);
                }}
            >
                <LabeledInput
                    label={t('signUp.displayName')}
                    id="sign-up-name"
                    name="displayName"
                    autoComplete="nickname"
                    error={errors.displayName}
                    description={t('signUp.displayNameHint')}
                />
                <LabeledInput
                    label={t('common.email')}
                    id="sign-up-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    error={errors.email}
                />
                <PasswordInput
                    label={t('common.password')}
                    id="sign-up-password"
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
                    id="sign-up-confirm"
                    name="confirm"
                    autoComplete="new-password"
                    error={errors.confirm}
                />
                <FormError message={error} />
                <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={pending}
                >
                    {pending ? t('signUp.submitting') : t('signUp.submit')}
                </Button>
                <p className="text-center text-xs text-hud-muted">
                    {t.rich('signUp.consent', {
                        terms: (chunks) => (
                            <a
                                href={LEGAL_PATH[locale].terms}
                                className="underline hover:text-hud-ink"
                            >
                                {chunks}
                            </a>
                        ),
                        privacy: (chunks) => (
                            <a
                                href={LEGAL_PATH[locale].privacy}
                                className="underline hover:text-hud-ink"
                            >
                                {chunks}
                            </a>
                        ),
                    })}
                </p>
            </form>
        </AuthCard>
    );
}
