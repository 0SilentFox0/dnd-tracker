'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { LEGAL_CONTACT_EMAIL } from '@/lib/constants/platform/site';
import { useDeleteAccount } from '@/lib/hooks/account';

const sameEmail = (a: string, b: string) =>
    a.trim().toLowerCase() === b.toLowerCase();

export function DeleteAccountSection({ email }: { email: string }) {
    const t = useTranslations('auth.deleteAccount');

    const { remove, reset, isPending, error, isBlocked } = useDeleteAccount();

    const [open, setOpen] = useState(false);

    const [typed, setTyped] = useState('');

    const close = (next: boolean) => {
        if (isPending) return;

        setOpen(next);
        setTyped('');
        reset();
    };

    return (
        <section className="ds-panel p-4 sm:p-5">
            <Disclosure
                headingLevel={2}
                className="border-b-0"
                triggerClassName="hud-sc text-sm tracking-[.12em] text-hud-ink uppercase"
                summary={t('title')}
            >
                <div className="space-y-3 pt-3">
                    <p className="text-sm text-hud-soft">{t('text')}</p>
                    <Button
                        type="button"
                        variant="destructive"
                        onClick={() => setOpen(true)}
                    >
                        {t('open')}
                    </Button>
                </div>
            </Disclosure>
            <ResponsiveDialog
                hud
                open={open}
                onOpenChange={close}
                title={t('dialogTitle')}
                description={t('dialogText')}
                footer={
                    <>
                        <Button
                            type="button"
                            variant="ghost"
                            disabled={isPending}
                            onClick={() => close(false)}
                        >
                            {t('cancel')}
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={!sameEmail(typed, email) || isPending}
                            onClick={() => void remove(email)}
                        >
                            {t('button')}
                        </Button>
                    </>
                }
            >
                <div className="flex flex-col gap-3">
                    <Label
                        variant="plain"
                        className="flex flex-col gap-1 text-xs text-hud-muted"
                    >
                        {t('confirmLabel', { email })}
                        <Input
                            value={typed}
                            autoComplete="off"
                            inputMode="email"
                            className="min-h-10"
                            onChange={(e) => setTyped(e.target.value)}
                        />
                    </Label>
                    {error ? (
                        <p role="alert" className="text-sm text-destructive">
                            {isBlocked
                                ? t('blocked', {
                                      contactEmail: LEGAL_CONTACT_EMAIL,
                                  })
                                : t('failed')}
                        </p>
                    ) : null}
                </div>
            </ResponsiveDialog>
        </section>
    );
}
