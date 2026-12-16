'use client';

import { type KeyboardEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    ChevronUp,
    Copy,
    Eye,
    EyeOff,
    Hand,
    Play,
    Trash2,
} from 'lucide-react';

import { HudButton } from '@/components/hud';
import {
    EFFECT_ICONS,
    OverlayToolIcon,
    PenToolIcon,
    ZoneRevealToolIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { Input } from '@/components/ui/input';
import { LAYER_NAME_MAX } from '@/lib/constants/show';
import type { LayerEditing } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { SlideLayer } from '@/types/show-layers';

export interface LayerRowProps {
    layer: SlideLayer;
    label: string;
    place: { index: number; count: number };
    selected: boolean;
    edit: LayerEditing;
}

export function LayerRow({ layer, label, place, selected, edit }: LayerRowProps) {
    const te = useTranslations('showEditor');

    const [draft, setDraft] = useState<string | null>(null);

    const { id } = layer;

    const { actions, tools } = edit;

    const hidden = edit.hidden.has(id);

    const commit = () => {
        if (draft === null) return;

        const name = draft.trim();

        if (name !== label) actions.update(id, { name: name || null });

        setDraft(null);
    };

    const named = (key: 'moveUp' | 'moveDown' | 'duplicate' | 'remove') => ({
        name: te(`layers.${key}.name`),
        hint: te(`layers.${key}.hint`),
    });

    const top = place.index === place.count - 1;

    const bottom = place.index === 0;

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.target !== e.currentTarget) return;

        if (e.key === 'F2') {
            e.preventDefault();
            setDraft(label);
        } else if (e.altKey && e.key === 'ArrowUp' && !top) {
            e.preventDefault();
            actions.move(id, place.index + 1);
        } else if (e.altKey && e.key === 'ArrowDown' && !bottom) {
            e.preventDefault();
            actions.move(id, place.index - 1);
        }
    };

    const start = layer.start === 'auto' ? 'auto' : 'manual';

    const Icon =
        layer.type === 'effect'
            ? EFFECT_ICONS[layer.kind]
            : layer.type === 'reveal'
              ? ZoneRevealToolIcon
              : layer.type === 'drawing'
                ? PenToolIcon
                : OverlayToolIcon;

    return (
        <div
            role="group"
            aria-label={label}
            tabIndex={0}
            onKeyDown={onKeyDown}
            className={cn(
                'flex flex-wrap items-center gap-x-1 gap-y-0.5 rounded-lg px-1.5 py-1 outline-none focus-visible:ring-1 focus-visible:ring-hud-accent',
                selected ? 'text-hud-accent' : 'text-hud-ink'
            )}
        >
            <div className="flex min-w-[9rem] flex-1 items-center gap-1">
            <Icon aria-hidden className="size-5 shrink-0" />
            {draft === null ? (
                <HudButton
                    aria-current={selected}
                    title={te('layers.select.hint')}
                    onClick={() => tools.select({ layerId: id })}
                    onDoubleClick={() => setDraft(label)}
                    className="min-w-0 flex-1 truncate rounded-lg px-1 py-1 text-left text-sm"
                >
                    {label}
                </HudButton>
            ) : (
                <Input
                    autoFocus
                    aria-label={te('layers.renameLabel')}
                    maxLength={LAYER_NAME_MAX}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commit}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') commit();

                        if (e.key === 'Escape') setDraft(null);
                    }}
                    className="h-8 min-w-0 flex-1"
                />
            )}
            </div>
            <div className="ml-auto flex items-center gap-0.5">
            <HudToolTile
                compact
                icon={start === 'auto' ? Play : Hand}
                label={{
                    name: te(`layers.start.${start}.name`),
                    hint: te(`layers.start.${start}.hint`),
                }}
                onClick={() =>
                    actions.update(id, {
                        start: start === 'auto' ? 'manual' : 'auto',
                    })
                }
            />
            <HudToolTile
                compact
                icon={hidden ? EyeOff : Eye}
                label={{
                    name: te(`layers.preview.${hidden ? 'show' : 'hide'}.name`),
                    hint: te(`layers.preview.${hidden ? 'show' : 'hide'}.hint`),
                }}
                state={{ active: hidden }}
                onClick={() => edit.toggleHidden(id)}
            />
            <HudToolTile
                compact
                icon={ChevronUp}
                label={named('moveUp')}
                state={{ disabled: top }}
                onClick={() => actions.move(id, place.index + 1)}
            />
            <HudToolTile
                compact
                icon={ChevronDown}
                label={named('moveDown')}
                state={{ disabled: bottom }}
                onClick={() => actions.move(id, place.index - 1)}
            />
            <HudToolTile
                compact
                icon={Copy}
                label={named('duplicate')}
                onClick={() => actions.duplicate(id)}
            />
            <HudToolTile
                compact
                icon={Trash2}
                label={named('remove')}
                state={{ danger: true }}
                onClick={() => actions.remove(id)}
            />
            </div>
        </div>
    );
}
