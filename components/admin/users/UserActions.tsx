'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { UserBanDialog } from './UserBanDialog';
import { UserDeleteDialog } from './UserDeleteDialog';

import { Button } from '@/components/ui/button';
import { useAdminUserActions } from '@/lib/hooks/admin';
import { useConfirm } from '@/lib/hooks/common';
import type { AdminUserDetail } from '@/types/platform/admin';

export function UserActions({
    user,
    templates,
    selfId,
}: {
    user: AdminUserDetail['user'];
    templates: AdminUserDetail['templates'];
    selfId: string;
}) {
    const t = useTranslations('admin.actions');

    const confirm = useConfirm();

    const actions = useAdminUserActions(user.id);

    const [dialog, setDialog] = useState<'ban' | 'delete' | null>(null);

    if (user.id === selfId)
        return <p className="text-sm text-hud-muted">{t('self')}</p>;

    const close = () => {
        setDialog(null);
        actions.remove.reset();
        actions.ban.reset();
    };

    const failed =
        actions.ban.isError || actions.unban.isError || actions.signOut.isError;

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                {user.bannedUntil ? (
                    <Button
                        variant="outline"
                        disabled={actions.unban.isPending}
                        onClick={async () => {
                            const ok = await confirm({
                                title: t('unbanTitle', {
                                    name: user.displayName,
                                }),
                                description: t('unbanText'),
                                confirmLabel: t('confirm'),
                                cancelLabel: t('cancel'),
                            });

                            if (ok) actions.unban.mutate();
                        }}
                    >
                        {t('unban')}
                    </Button>
                ) : (
                    <Button variant="outline" onClick={() => setDialog('ban')}>
                        {t('ban')}
                    </Button>
                )}
                <Button
                    variant="outline"
                    disabled={actions.signOut.isPending}
                    onClick={async () => {
                        const ok = await confirm({
                            title: t('signOutTitle', {
                                name: user.displayName,
                            }),
                            description: t('signOutText'),
                            confirmLabel: t('confirm'),
                            cancelLabel: t('cancel'),
                        });

                        if (ok) actions.signOut.mutate();
                    }}
                >
                    {t('signOut')}
                </Button>
                <Button
                    variant="destructive"
                    onClick={() => setDialog('delete')}
                >
                    {t('delete')}
                </Button>
            </div>
            {failed && (
                <p role="alert" className="text-sm text-destructive">
                    {t('failed')}
                </p>
            )}
            <UserBanDialog
                user={user}
                ban={actions.ban}
                open={dialog === 'ban'}
                onClose={close}
            />
            <UserDeleteDialog
                user={user}
                templates={templates}
                actions={actions}
                open={dialog === 'delete'}
                onClose={close}
            />
        </div>
    );
}
