'use client';

import { useTranslations } from 'next-intl';

import { NumberField } from '../NumberField';

import { HudSegmented } from '@/components/hud';
import { SelectField } from '@/components/ui/select-field';
import {
    type MagicLayersRules,
    MAX_MANA,
} from '@/lib/utils/rules/magic-layers/schema';

type Recovery = MagicLayersRules['recovery'];

export function RecoveryFields({
    recovery,
    kind,
    onChange,
    restNote,
}: {
    recovery: Recovery;
    /** Replaces the short rest setting where the base has only one rest */
    restNote?: string;
    /** Copies return all or nothing */
    kind: 'mana' | 'copies';
    onChange: (recovery: Recovery) => void;
}) {
    const t = useTranslations('rulesBuilder.magic');

    const set = (patch: Partial<Recovery>) =>
        onChange({ ...recovery, ...patch });

    const { short } = recovery;

    const picked = typeof short === 'number' ? 'number' : short;

    const modes =
        kind === 'mana'
            ? (['none', 'half', 'all', 'number'] as const)
            : (['none', 'all'] as const);

    const labels = {
        none: t('shortNone'),
        half: t('shortHalf'),
        all: t('shortAll'),
        number: t('shortNumber'),
    };

    return (
        <div className="space-y-3">
            {restNote ? (
                <p className="text-sm text-hud-muted">{restNote}</p>
            ) : (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-hud-ink">{t('breather')}</p>
                        <SelectField
                            aria-label={t('breather')}
                            className="w-40"
                            value={
                                kind === 'copies' && picked !== 'all'
                                    ? 'none'
                                    : picked
                            }
                            options={modes.map((value) => ({
                                value,
                                label: labels[value],
                            }))}
                            onValueChange={(mode) =>
                                set({
                                    short:
                                        mode === 'number'
                                            ? 1
                                            : (mode as 'none' | 'half' | 'all'),
                                })
                            }
                        />
                    </div>
                    {kind === 'mana' && typeof short === 'number' && (
                        <NumberField
                            label={t('shortAmount')}
                            value={short}
                            range={[0, MAX_MANA]}
                            onCommit={(value) => set({ short: value })}
                        />
                    )}
                    <p className="text-sm text-hud-muted">{t('fullRest')}</p>
                </>
            )}
            {kind === 'mana' && (
                <>
                    <NumberField
                        label={t('perRound')}
                        description={t('perRoundHint')}
                        value={recovery.perRound}
                        range={[0, 999]}
                        onCommit={(perRound) => set({ perRound })}
                    />
                    <div className="space-y-1">
                        <p className="text-sm text-hud-muted">{t('start')}</p>
                        <HudSegmented
                            id="rules-magic-start"
                            label={t('start')}
                            value={recovery.start}
                            options={[
                                { value: 'full', label: t('startFull') },
                                { value: 'empty', label: t('startEmpty') },
                            ]}
                            onValueChange={(start) => set({ start })}
                        />
                    </div>
                </>
            )}
        </div>
    );
}
