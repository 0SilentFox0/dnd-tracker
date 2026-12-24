'use client';

import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { useSettlePending } from '@/systems/wfrp/hooks';
import type { WfrpPending } from '@/systems/wfrp/rules/spell-state';

export function PendingQueue({
    campaignId,
    characterId,
    pending,
}: {
    campaignId: string;
    characterId: string;
    pending: WfrpPending;
}) {
    const t = useTranslations('characterProfile.wfrp.pending');

    const settle = useSettlePending(campaignId, characterId);

    return (
        <div className="border-hud-border mt-3 space-y-2 rounded-sm border px-2 py-2">
            <p className="text-sm font-medium text-hud-ink">{t('title')}</p>
            <ul className="space-y-1 text-sm text-hud-bone">
                {pending.corruption !== undefined && (
                    <li>{t('corruption', { delta: pending.corruption })}</li>
                )}
                {pending.ailments?.map((a, i) => (
                    <li key={`${a.op}-${a.kind}-${a.label ?? ''}-${i}`}>
                        {t('ailment', { kind: a.kind, op: a.op })}
                        {a.label ? ` (${a.label})` : ''}
                    </li>
                ))}
            </ul>
            <HudButton
                className="border-hud-border rounded-sm border px-3 py-1 text-sm"
                disabled={settle.isPending}
                onClick={() => void settle.mutateOk()}
            >
                {t('apply')}
            </HudButton>
        </div>
    );
}
