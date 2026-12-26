'use client';

import { useTranslations } from 'next-intl';

import { HudButton, HudToggleChip } from '@/components/hud';
import type { ParticipantSide } from '@/lib/constants/battle';
import { START_ZONES_MAX } from '@/lib/constants/battle/map-limits';
import type { usePlacementZones } from '@/lib/hooks/battles';

type Zones = Pick<
    ReturnType<typeof usePlacementZones>,
    'mode' | 'setMode' | 'full' | 'zones' | 'remove' | 'clear'
>;

const SIDES: ParticipantSide[] = ['ally', 'enemy'];

export function ZoneToolbar({ zones }: { zones: Zones }) {
    const t = useTranslations('battleSetup.placement.zones');

    const { mode, setMode, remove, clear } = zones;

    const total = zones.zones.ally.length + zones.zones.enemy.length;

    return (
        <div className="grid gap-2">
            <div
                role="group"
                aria-label={t('label')}
                className="flex flex-wrap items-center gap-2"
            >
                {SIDES.map((side) => (
                    <HudToggleChip
                        key={side}
                        active={mode === side}
                        onClick={() => setMode(mode === side ? 'off' : side)}
                    >
                        {t(`draw.${side}`)}
                    </HudToggleChip>
                ))}
                <HudButton
                    className="rounded-lg px-3 py-1.5"
                    disabled={total === 0}
                    onClick={clear}
                >
                    {t('clear')}
                </HudButton>
            </div>
            {mode !== 'off' && (
                <p className="text-xs text-hud-muted">{t('drawHint')}</p>
            )}
            {zones.full && (
                <p role="status" className="text-xs text-hud-accent-fg">
                    {t('full', { max: START_ZONES_MAX })}
                </p>
            )}
            {total > 0 && (
                <ul aria-label={t('label')} className="grid gap-1">
                    {SIDES.flatMap((side) =>
                        zones.zones[side].map((r, i) => (
                            <li
                                key={`${side}:${i}`}
                                data-zone-item={side}
                                className="flex items-center gap-2 text-xs"
                            >
                                <span
                                    aria-hidden
                                    className="size-2 rounded-sm"
                                    style={{ background: `var(--${side})` }}
                                />
                                <span className="min-w-0 flex-1">
                                    {t('item', {
                                        side: t(`side.${side}`),
                                        w: r.w,
                                        h: r.h,
                                        x: r.x + 1,
                                        y: r.y + 1,
                                    })}
                                </span>
                                <HudButton
                                    className="rounded-lg px-2 py-1"
                                    aria-label={t('remove', {
                                        side: t(`side.${side}`),
                                        n: i + 1,
                                    })}
                                    onClick={() => remove(side, i)}
                                >
                                    {t('removeShort')}
                                </HudButton>
                            </li>
                        ))
                    )}
                </ul>
            )}
        </div>
    );
}
