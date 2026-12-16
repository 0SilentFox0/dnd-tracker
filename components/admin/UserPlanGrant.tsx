'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { AdminPlanBadge } from '@/components/admin/AdminPlanBadge';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PAID_PLAN_IDS, type PaidPlanId } from '@/lib/constants/plans';
import { DAY_MS } from '@/lib/constants/time';
import { useAdminUserActions } from '@/lib/hooks/admin';
import { useConfirm } from '@/lib/hooks/common';
import { PLAN_GRANT_NOTE_MAX } from '@/lib/schemas/admin';
import type { AdminUserDetail } from '@/types/admin';

export function UserPlanGrant({ user }: { user: AdminUserDetail['user'] }) {
    const t = useTranslations('admin.plan');

    const names = useTranslations('billing');

    const confirm = useConfirm();

    const actions = useAdminUserActions(user.id);

    const { grant } = user.plan;

    const [plan, setPlan] = useState<PaidPlanId>(grant?.plan ?? 'legend');

    const [date, setDate] = useState(grant?.expiresAt?.slice(0, 10) ?? '');

    const [note, setNote] = useState(grant?.note ?? '');

    const [minDate] = useState(() =>
        new Date(Date.now() + DAY_MS).toISOString().slice(0, 10)
    );

    const busy = actions.grantPlan.isPending || actions.revokePlan.isPending;

    const error = actions.grantPlan.error ?? actions.revokePlan.error;

    const resetFields = () => {
        setDate('');
        setNote('');
    };

    const submit = async () => {
        const ok = await confirm({
            title: t('grantTitle', {
                name: user.displayName,
                plan: names(`plans.${plan}.name`),
            }),
            description: date
                ? t('grantTextUntil', { date })
                : t('grantTextForever'),
            confirmLabel: t('confirm'),
            cancelLabel: t('cancel'),
        });

        if (ok)
            actions.grantPlan.mutate(
                {
                    plan,
                    expiresAt: date || null,
                    note: note.trim() || null,
                },
                { onSuccess: resetFields }
            );
    };

    const revoke = async () => {
        const ok = await confirm({
            title: t('revokeTitle', { name: user.displayName }),
            description: t('revokeText'),
            confirmLabel: t('confirm'),
            cancelLabel: t('cancel'),
        });

        if (ok) actions.revokePlan.mutate(undefined, { onSuccess: resetFields });
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-base">
                <span className="text-hud-muted">{t('current')}</span>
                <AdminPlanBadge plan={user.plan} />
            </div>
            {grant?.note && (
                <p className="text-sm text-hud-muted">
                    {t('noteLine', { note: grant.note })}
                </p>
            )}
            <div className="flex flex-col gap-3 sm:max-w-md">
                <HudSegmented
                    id="admin-grant-plan"
                    label={t('planLabel')}
                    value={plan}
                    onValueChange={setPlan}
                    options={PAID_PLAN_IDS.map((p) => ({
                        value: p,
                        label: names(`plans.${p}.name`),
                    }))}
                />
                <Label
                    variant="plain"
                    className="flex flex-col gap-1 text-xs text-hud-muted"
                >
                    {t('expiresLabel')}
                    <Input
                        type="date"
                        value={date}
                        min={minDate}
                        className="min-h-10"
                        onChange={(e) => setDate(e.target.value)}
                    />
                </Label>
                <Label
                    variant="plain"
                    className="flex flex-col gap-1 text-xs text-hud-muted"
                >
                    {t('noteLabel')}
                    <Input
                        value={note}
                        maxLength={PLAN_GRANT_NOTE_MAX}
                        className="min-h-10"
                        onChange={(e) => setNote(e.target.value)}
                    />
                </Label>
            </div>
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={busy} onClick={submit}>
                    {grant ? t('update') : t('grant')}
                </Button>
                {grant && (
                    <Button variant="outline" disabled={busy} onClick={revoke}>
                        {t('revoke')}
                    </Button>
                )}
            </div>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error.message || t('failed')}
                </p>
            )}
        </div>
    );
}
