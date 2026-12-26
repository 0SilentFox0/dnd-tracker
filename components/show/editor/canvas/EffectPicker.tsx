'use client';

import { useTranslations } from 'next-intl';

import { HudToolbar } from '@/components/hud';
import { EFFECT_ICONS } from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { EFFECT_KINDS } from '@/lib/constants/media/show';
import type { LayerEditing } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';

export function EffectPicker({ edit }: { edit: LayerEditing }) {
    const te = useTranslations('showEditor');

    const { picker } = edit.zones;

    if (!picker) return null;

    const [x, y] = picker.at;

    return (
        <div
            className={cn(
                'absolute z-10',
                x > 0.5 && '-translate-x-full',
                y > 0.5 ? '-translate-y-full' : 'translate-y-2'
            )}
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
        >
            <HudToolbar
                label={te('effectPicker.label')}
                className="flex-nowrap bg-[var(--palette-panel)] [--hud-cell:40px]"
            >
                {EFFECT_KINDS.map((k, i) => (
                    <HudToolTile
                        key={k}
                        variant="compact"
                        icon={EFFECT_ICONS[k]}
                        label={{
                            name: te(`effects.${k}.name`),
                            hint: te(`effects.${k}.hint`),
                            hotkey: String(i + 1),
                        }}
                        onClick={() => edit.actions.addEffect(k)}
                    />
                ))}
            </HudToolbar>
        </div>
    );
}
