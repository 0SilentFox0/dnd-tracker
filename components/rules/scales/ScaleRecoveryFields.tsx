'use client';

import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { MAX_SCALE_RECOVERY, SCALE_RECOVERY_EVENTS } from '@/lib/utils/rules/scales/constants';
import type { RecoveryEvent, Scale, ScaleRecovery } from '@/lib/utils/rules/scales/schema';

const REST_EVENTS: readonly RecoveryEvent[] = [
    'shortRest',
    'longRest',
    'session',
];

export function ScaleRecoveryFields({
    scale,
    restsOff,
    missing,
    onChange,
}: {
    scale: Scale;
    /** The rules have no rests, so a rest recovery never runs */
    restsOff: boolean;
    /** Rest events the rules have no rest for */
    missing: readonly RecoveryEvent[];
    onChange: (recovery: ScaleRecovery[]) => void;
}) {
    const t = useTranslations('rulesBuilder.scales.recovery');

    const { recovery } = scale;

    const set = (i: number, next: ScaleRecovery) =>
        onChange(recovery.map((r, j) => (j === i ? next : r)));

    return (
        <fieldset className="space-y-2">
            <legend className="hud-sc text-sm text-hud-soft">
                {t('title')}
            </legend>
            {recovery.length === 0 && (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            )}
            {recovery.map((r, i) => (
                <div key={i} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <SelectField
                            aria-label={t('on')}
                            className="w-44"
                            value={r.on}
                            options={SCALE_RECOVERY_EVENTS.map((on) => ({
                                value: on,
                                label: t(`onOptions.${on}`),
                            }))}
                            onValueChange={(on) =>
                                set(i, { ...r, on: on as RecoveryEvent })
                            }
                        />
                        <SelectField
                            aria-label={t('to')}
                            className="w-52"
                            value={r.to === 'start' ? 'start' : 'add'}
                            options={(['start', 'add'] as const).map((to) => ({
                                value: to,
                                label: t(`toOptions.${to}`),
                            }))}
                            onValueChange={(to) =>
                                set(i, {
                                    ...r,
                                    to: to === 'start' ? 'start' : -1,
                                })
                            }
                        />
                        {r.to !== 'start' && (
                            <NumberInput
                                aria-label={t('amount')}
                                className="w-20"
                                min={-200}
                                max={200}
                                emptyValue={0}
                                value={r.to}
                                onChange={(to) => set(i, { ...r, to })}
                            />
                        )}
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('remove')}
                            title={t('remove')}
                            onClick={() =>
                                onChange(recovery.filter((_, j) => j !== i))
                            }
                        >
                            <X aria-hidden />
                        </Button>
                    </div>
                    {((restsOff && REST_EVENTS.includes(r.on)) ||
                        missing.includes(r.on)) && (
                        <p className="text-sm text-hud-muted">
                            {t(
                                restsOff
                                    ? 'restUnavailable'
                                    : 'restUnavailableBase'
                            )}
                        </p>
                    )}
                </div>
            ))}
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={recovery.length >= MAX_SCALE_RECOVERY}
                onClick={() =>
                    onChange([...recovery, { on: 'longRest', to: 'start' }])
                }
            >
                <Plus aria-hidden />
                {t('add')}
            </Button>
        </fieldset>
    );
}
