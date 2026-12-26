'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    type FreshCheck,
    useFreshChecks,
    useFxEnabled,
} from '@/lib/hooks/battle';
import { TURN_SKIP_MS } from '@/lib/utils/battle/flows';
import { checkDiceLanded, hasThrow } from '@/lib/utils/battle/fx/check-dice';
import { signed } from '@/lib/utils/common/format/format';

/** Full result of a check that gave an extra turn or took the turn away */
export function CheckResultCard() {
    const t = useTranslations('battle.checkRoll');

    const next = useFreshChecks().find((e) => e.check.outcome !== 'none');

    const { enabled } = useFxEnabled();

    const [shown, setShown] = useState<FreshCheck | null>(null);

    const show = useEffectEvent(() => {
        if (next) setShown(next);
    });

    const nextId = next?.check.id;

    const thrown = enabled && !!next && hasThrow(next.check);

    useEffect(() => {
        if (!nextId) return;

        const wait = new AbortController();

        const landed = thrown
            ? checkDiceLanded(nextId, wait.signal)
            : Promise.resolve();

        void landed.then(() => {
            if (!wait.signal.aborted) show();
        });

        return () => wait.abort();
    }, [nextId, thrown]);

    const halted = shown?.check.outcome === 'halt';

    useEffect(() => {
        if (!halted) return;

        const id = setTimeout(() => setShown(null), TURN_SKIP_MS);

        return () => clearTimeout(id);
    }, [halted, shown]);

    if (!shown) return null;

    const { participant, check } = shown;

    const name = participant.basicInfo.name;

    const close = () => setShown(null);

    return (
        <ResponsiveDialog
            open
            onOpenChange={close}
            hud
            title={t(halted ? 'haltTitle' : 'extraTitle')}
            description={t(halted ? 'haltText' : 'extraText', { name })}
            footer={<Button onClick={close}>{t('toBattle')}</Button>}
        >
            <div className="space-y-1 py-2 text-center">
                <p className="hud-num text-3xl">{check.die}</p>
                {!!check.bonus && (
                    <p className="text-sm text-[var(--hud-muted)]">
                        {t('bonus', { bonus: signed(check.bonus) })}
                    </p>
                )}
                {check.atLeast !== undefined && (
                    <p className="text-sm text-[var(--hud-muted)]">
                        {t('need', { target: check.atLeast })}
                    </p>
                )}
            </div>
        </ResponsiveDialog>
    );
}
