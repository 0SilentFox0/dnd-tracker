'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { useAdminUserActions } from '@/lib/hooks/admin';
import type { AdminUserDetail } from '@/types/platform/admin';

const sameEmail = (a: string, b: string) =>
    a.trim().toLowerCase() === b.toLowerCase();

export function UserDeleteDialog({
    user,
    templates,
    actions,
    open,
    onClose,
}: {
    user: AdminUserDetail['user'];
    templates: AdminUserDetail['templates'];
    actions: Pick<
        ReturnType<typeof useAdminUserActions>,
        'remove' | 'blockedTemplateIds'
    >;
    open: boolean;
    onClose: () => void;
}) {
    const t = useTranslations('admin.actions');

    const router = useRouter();

    const [typed, setTyped] = useState('');

    const { remove, blockedTemplateIds } = actions;

    const close = () => {
        setTyped('');
        onClose();
    };

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={(o) => !o && !remove.isPending && close()}
            title={t('deleteTitle', { name: user.displayName })}
            description={t('deleteText')}
            footer={
                <>
                    <Button
                        variant="ghost"
                        disabled={remove.isPending}
                        onClick={close}
                    >
                        {t('cancel')}
                    </Button>
                    <Button
                        variant="destructive"
                        disabled={
                            !sameEmail(typed, user.email) || remove.isPending
                        }
                        onClick={() =>
                            remove.mutate(user.email, {
                                onSuccess: () => router.push('/admin/users'),
                            })
                        }
                    >
                        {t('delete')}
                    </Button>
                </>
            }
        >
            <div className="flex flex-col gap-3">
                <Label
                    variant="plain"
                    className="flex flex-col gap-1 text-xs text-hud-muted"
                >
                    {t('deleteLabel', { email: user.email })}
                    <Input
                        value={typed}
                        autoComplete="off"
                        inputMode="email"
                        className="min-h-10"
                        onChange={(e) => setTyped(e.target.value)}
                    />
                </Label>
                {remove.isError &&
                    (blockedTemplateIds.length ? (
                        <div role="alert" className="text-sm text-destructive">
                            <p>{t('blocked')}</p>
                            <ul className="list-disc pl-5">
                                {blockedTemplateIds.map((id) => (
                                    <li key={id}>
                                        {templates.find((x) => x.id === id)
                                            ?.name ?? id}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <p role="alert" className="text-sm text-destructive">
                            {t('failed')}
                        </p>
                    ))}
            </div>
        </ResponsiveDialog>
    );
}
