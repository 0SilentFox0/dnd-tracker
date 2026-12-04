'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { GameClockBadge } from './GameClockBadge';

import { Button } from '@/components/ui/button';
import { LabeledInput } from '@/components/ui/labeled-input';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { MAX_CLOCK_STEP } from '@/lib/constants/game-clock';
import { useAdvanceClock } from '@/lib/hooks/campaigns';

const STEPS = [
    { key: 'plus10', minutes: 10 },
    { key: 'plus1h', minutes: 60 },
    { key: 'plus8h', minutes: 480 },
] as const;

export function GameClockControl({ campaignId }: { campaignId: string }) {
    const t = useTranslations('rest.clock');

    const advance = useAdvanceClock(campaignId);

    const [open, setOpen] = useState(false);

    const [custom, setCustom] = useState('');

    const customMinutes = Math.floor(Number(custom));

    const valid = customMinutes >= 1 && customMinutes <= MAX_CLOCK_STEP;

    const run = (minutes: number) => advance.mutateOk(minutes);

    return (
        <div className="flex flex-wrap items-center gap-2">
            <GameClockBadge campaignId={campaignId} />
            {STEPS.map((s) => (
                <Button
                    key={s.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={advance.isPending}
                    onClick={() => void run(s.minutes)}
                >
                    {t(s.key)}
                </Button>
            ))}
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(true)}
            >
                {t('custom')}
            </Button>
            <ResponsiveDialog
                hud
                open={open}
                onOpenChange={setOpen}
                title={t('customTitle')}
                description={t('customDescription')}
                footer={
                    <Button
                        type="button"
                        disabled={!valid || advance.isPending}
                        onClick={() =>
                            void run(customMinutes).then((ok) => {
                                if (ok) {
                                    setOpen(false);
                                    setCustom('');
                                }
                            })
                        }
                    >
                        {t('advance')}
                    </Button>
                }
            >
                <LabeledInput
                    label={t('minutes')}
                    type="number"
                    min={1}
                    max={MAX_CLOCK_STEP}
                    inputMode="numeric"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                />
            </ResponsiveDialog>
        </div>
    );
}
