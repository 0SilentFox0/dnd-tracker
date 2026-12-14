'use client';

import { useTranslations } from 'next-intl';

import type { SlotFace } from './previewParticipants';

import { HudToggleChip } from '@/components/hud';
import { ParticipantSide } from '@/lib/constants/battle';
import type { StartSlot } from '@/lib/utils/battle/placement';

interface UnplacedTrayProps {
    slots: StartSlot[];
    faces: Map<string, SlotFace>;
    selected: string | null;
    onSelect: (key: string | null) => void;
}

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
                        <h4 className="hud-label mb-1.5">{t(`side.${side}`)}</h4>
                        <ul className="flex flex-wrap gap-1.5">
                            {items.map((s) => {
                                const name = faces.get(s.key)?.name ?? s.id;

                                return (
                                    <li key={s.key}>
                                        <HudToggleChip
                                            active={selected === s.key}
                                            aria-label={t('select', { name })}
                                            onClick={() =>
                                                onSelect(
                                                    selected === s.key
                                                        ? null
                                                        : s.key
                                                )
                                            }
                                        >
                                            {name}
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
