'use client';

import { useTranslations } from 'next-intl';

import { StatsCanonPanel } from './CanonPanels';
import { ModeTabs } from './OptionCard';
import { StatRow } from './StatRow';
import type { WfrpDraftFormState } from './types';

import { Button } from '@/components/ui/button';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/keys';
import { STAT_FLOOR } from '@/systems/wfrp/rules/creation';

export function StatsStep({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.stats');

    const tg = useTranslations('gameTerms.characteristics');

    const { mode, setMode, rolls, roll, arranged, points, budget } = form.stats;

    const xp = form.xp?.statBonus;

    const modes = (['rolled', 'rearranged', 'free'] as const).map((m) => ({
        value: m,
        label: `${t(`modes.${m}`)}${xp ? ` (${t('bonus', { xp: xp[m] })})` : ''}`,
    }));

    const spent = points.reduce((a, b) => a + b, 0);

    const values =
        mode === 'free' ? points : mode === 'rearranged' ? arranged : rolls;

    const total = (i: number) =>
        STAT_FLOOR +
        (form.profile?.mods[CHARACTERISTIC_KEYS[i]] ?? 0) +
        (form.canon?.distribution.values[CHARACTERISTIC_KEYS[i]] ?? 0) +
        values[i];

    return (
        <div className="space-y-3">
            <p className="text-sm text-hud-muted">{t('hint')}</p>
            <ModeTabs
                label={t('modeLabel')}
                value={mode}
                options={modes}
                onChange={setMode}
            />
            {mode !== 'free' && (
                <>
                    {rolls.length === 0 && (
                        <>
                            <Button
                                type="button"
                                className="w-full sm:w-auto"
                                onClick={roll}
                            >
                                {t('roll')}
                            </Button>
                            <p className="text-sm text-hud-muted">
                                {t('rollFirst')}
                            </p>
                        </>
                    )}
                    {mode === 'rearranged' && rolls.length > 0 && (
                        <p className="text-sm text-hud-muted">
                            {t('swapHint')}
                        </p>
                    )}
                </>
            )}
            {mode === 'free' && (
                <p role="status" className="text-sm text-hud-muted">
                    {t('budget', { spent, budget })}
                </p>
            )}
            {form.canon && (
                <StatsCanonPanel
                    canon={form.canon}
                    label={(key) => tg(`${key as 'ws'}.label`)}
                />
            )}
            {values.length === CHARACTERISTIC_KEYS.length && (
                <ul className="grid gap-2">
                    {CHARACTERISTIC_KEYS.map((key, i) => (
                        <StatRow
                            key={key}
                            form={form}
                            statKey={key}
                            index={i}
                            value={values[i]}
                            total={total(i)}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}
