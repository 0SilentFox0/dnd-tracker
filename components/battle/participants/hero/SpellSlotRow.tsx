'use client';

import { useTranslations } from 'next-intl';

import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { HudButton } from '@/components/hud';
import { useNoOwnSlotLabel } from '@/components/systems/compose';
import { cn } from '@/lib/utils';
import { slotColumnCount } from '@/lib/utils/battle/hud/fit-label';
import type { SlotView } from '@/lib/utils/battle/view';

interface Props {
    slots: SlotView[];
    selected: number | null;
    onSelect(level: number): void;
    layout?: 'inline' | 'column';
}

export function SpellSlotRow({
    slots,
    selected,
    onSelect,
    layout = 'inline',
}: Props) {
    const t = useTranslations('battle.hero.slots');

    const useOwnLabel =
        useSystemBattleUi().useOwnSlotLabel ?? useNoOwnSlotLabel;

    const ownLabel = useOwnLabel();

    if (slots.length === 0) return null;

    const column = layout === 'column';

    const cols = slotColumnCount(slots.length);

    return (
        <div
            role="group"
            aria-label={t('title')}
            className={column ? 'hud-ribbon-slots' : 'flex flex-wrap gap-1'}
            data-cols={column ? cols : undefined}
            style={
                column && cols === 2
                    ? ({
                          '--slot-rows': Math.ceil(slots.length / cols),
                      } as React.CSSProperties)
                    : undefined
            }
        >
            {slots.map((s) => {
                const active =
                    selected === s.level &&
                    (!s.own ||
                        !slots.some((o) => !o.own && o.level === s.level));

                const label =
                    (s.own && ownLabel?.(s)) ||
                    t('label', {
                        level: s.level,
                        current: s.current,
                        max: s.max,
                    });

                if (column)
                    return (
                        <HudButton
                            key={s.own ? 'own' : s.level}
                            type="button"
                            aria-pressed={active}
                            aria-label={label}
                            data-own={s.own || undefined}
                            data-empty={s.current === 0}
                            title={label}
                            onClick={() => onSelect(s.level)}
                            className="hud-slot focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                            <span className="hud-slot-roman hud-sc">
                                {s.roman}
                            </span>
                            <span aria-hidden className="hud-slot-pips">
                                {Array.from({ length: s.max }, (_, i) => (
                                    <i
                                        key={i}
                                        data-used={i >= s.current || undefined}
                                    />
                                ))}
                            </span>
                        </HudButton>
                    );

                return (
                    <HudButton
                        key={s.own ? 'own' : s.level}
                        type="button"
                        aria-pressed={active}
                        aria-label={label}
                        onClick={() => onSelect(s.level)}
                        className={cn(
                            'flex size-10 flex-col items-center justify-center rounded-full border text-[var(--ink)]',
                            'focus-visible:ring-2 focus-visible:outline-none',
                            active
                                ? 'border-hud-accent ring-1'
                                : 'border-white/20',
                            s.current === 0 && 'opacity-50',
                            s.own && 'border-dashed'
                        )}
                    >
                        <span className="hud-sc text-sm leading-none font-bold">
                            {s.roman}
                        </span>
                        <span className="text-xs leading-none">
                            {s.current}/{s.max}
                        </span>
                    </HudButton>
                );
            })}
        </div>
    );
}
