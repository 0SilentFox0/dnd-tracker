'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import type { SlotFace } from './previewParticipants';

import { HudToggleChip } from '@/components/hud';
import { ParticipantSide } from '@/lib/constants/battle';
import { cn } from '@/lib/utils';
import type { StartSlot } from '@/lib/utils/battle/placement';
import { toMediaUrl } from '@/lib/utils/common/image-url';

interface UnplacedTrayProps {
    slots: StartSlot[];
    faces: Map<string, SlotFace>;
    selected: string | null;
    onSelect: (key: string | null) => void;
}

const TOKEN_PX = 44;

const RING = {
    [ParticipantSide.ALLY]: 'var(--ally)',
    [ParticipantSide.ENEMY]: 'var(--enemy)',
} as const;

const SIDES = [ParticipantSide.ALLY, ParticipantSide.ENEMY] as const;

export function UnplacedTray({
    slots,
    faces,
    selected,
    onSelect,
}: UnplacedTrayProps) {
    const t = useTranslations('battleSetup.placement');

    if (slots.length === 0)
        return <p className="text-sm text-hud-muted">{t('allPlaced')}</p>;

    return (
        <div className="grid gap-3">
            {SIDES.map((side) => {
                const items = slots.filter((s) => s.side === side);

                if (items.length === 0) return null;

                return (
                    <section key={side} aria-label={t(`side.${side}`)}>
                        <h4 className="hud-label mb-1.5">
                            {t(`side.${side}`)}
                        </h4>
                        <ul className="flex flex-wrap gap-2">
                            {items.map((s) => {
                                const face = faces.get(s.key);

                                const name = face?.name ?? s.id;

                                const active = selected === s.key;

                                return (
                                    <li key={s.key}>
                                        <HudToggleChip
                                            active={active}
                                            aria-label={t('select', { name })}
                                            title={name}
                                            onClick={() =>
                                                onSelect(active ? null : s.key)
                                            }
                                            className="h-auto w-16 flex-col gap-1 !rounded-md p-1"
                                        >
                                            <span
                                                className={cn(
                                                    'relative inline-flex items-center justify-center overflow-hidden rounded-full bg-hud-raised text-xs font-bold transition-transform',
                                                    active && 'scale-110'
                                                )}
                                                style={{
                                                    width: TOKEN_PX,
                                                    height: TOKEN_PX,
                                                    boxShadow: active
                                                        ? `0 0 0 2px var(--bone), 0 0 0 4px ${RING[side]}`
                                                        : `0 0 0 2px ${RING[side]}, 0 0 0 3px #000`,
                                                }}
                                            >
                                                {face?.avatar ? (
                                                    <Image
                                                        src={toMediaUrl(
                                                            face.avatar
                                                        )}
                                                        alt=""
                                                        fill
                                                        sizes={`${TOKEN_PX}px`}
                                                        className="object-cover"
                                                    />
                                                ) : (
                                                    <span aria-hidden>
                                                        {name.slice(0, 2)}
                                                    </span>
                                                )}
                                            </span>
                                            <span
                                                className={cn(
                                                    'w-full truncate text-center text-xs',
                                                    active
                                                        ? 'text-hud-accent'
                                                        : 'text-hud-muted'
                                                )}
                                            >
                                                {name}
                                            </span>
                                        </HudToggleChip>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                );
            })}
        </div>
    );
}
