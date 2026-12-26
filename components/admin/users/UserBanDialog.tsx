'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudSegmented } from '@/components/hud/HudSegmented';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { useAdminUserActions } from '@/lib/hooks/admin';
import { ADMIN_BAN_HOURS } from '@/lib/schemas/account/admin';
import type { AdminUserDetail } from '@/types/platform/admin';

type Hours = (typeof ADMIN_BAN_HOURS)[number];

const HOURS_KEY = { 24: 'ban24', 168: 'ban168', 876000: 'banForever' } as const;

export function UserBanDialog({
    user,
    ban,
    open,
    onClose,
}: {
    user: AdminUserDetail['user'];
    ban: ReturnType<typeof useAdminUserActions>['ban'];
    open: boolean;
    onClose: () => void;
}) {
    const t = useTranslations('admin.actions');

    const [hours, setHours] = useState<Hours>(168);

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={(o) => !o && onClose()}
            title={t('banTitle', { name: user.displayName })}
            footer={
                <>
                    <Button variant="ghost" onClick={onClose}>
                        {t('cancel')}
                    </Button>
                    <Button
                        variant="destructive"
                        disabled={ban.isPending}
                        onClick={() =>
                            ban.mutate(hours, { onSuccess: onClose })
                        }
                    >
                        {t('ban')}
                    </Button>
                </>
            }
        >
            <div className="flex flex-col gap-3 text-sm">
                <HudSegmented
                    id="admin-ban-hours"
                    label={t('banDuration')}
                    value={String(hours) as `${Hours}`}
                    onValueChange={(v) => setHours(Number(v) as Hours)}
                    options={ADMIN_BAN_HOURS.map((h) => ({
                        value: String(h) as `${Hours}`,
                        label: t(HOURS_KEY[h]),
                    }))}
                />
                <p className="text-hud-muted">{t('banNote')}</p>
                {ban.isError && (
                    <p role="alert" className="text-destructive">
                        {t('failed')}
                    </p>
                )}
            </div>
        </ResponsiveDialog>
    );
}
