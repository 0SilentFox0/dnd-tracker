'use client';

import { type KeyboardEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Eye, EyeOff } from 'lucide-react';

import { LayerNameInput } from './LayerNameInput';
import { LayerRowMenu } from './LayerRowMenu';

import { HudButton } from '@/components/hud';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { layerIcon } from '@/components/show/layer-icon';
import type { LayerEditing } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { SlideLayer } from '@/types/media/show-layers';

export interface LayerRowProps {
    layer: SlideLayer;
    label: string;
    place: { index: number; count: number };
    selected: boolean;
    edit: LayerEditing;
}

export function LayerRow({
    layer,
    label,
    place,
    selected,
    edit,
}: LayerRowProps) {
    const te = useTranslations('showEditor');

    const [renaming, setRenaming] = useState(false);

    const { id } = layer;

    const { actions, tools } = edit;

    const hidden = edit.hidden.has(id);

    const top = place.index === place.count - 1;

    const bottom = place.index === 0;

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.target !== e.currentTarget) return;

        if (e.key === 'F2') {
            e.preventDefault();
            setRenaming(true);
        } else if (e.altKey && e.key === 'ArrowUp' && !top) {
            e.preventDefault();
            actions.move(id, place.index + 1);
        } else if (e.altKey && e.key === 'ArrowDown' && !bottom) {
            e.preventDefault();
            actions.move(id, place.index - 1);
        }
    };

    const start = layer.start === 'auto' ? 'auto' : 'manual';

    const Icon = layerIcon(layer);

    const preview = hidden ? 'show' : 'hide';

    return (
        <div
            role="group"
            aria-label={label}
            tabIndex={0}
            onKeyDown={onKeyDown}
            className={cn(
                'flex h-9 items-center gap-1 rounded-lg px-1 outline-none [--hud-cell:32px] hover:bg-hud-panel-2/60 focus-visible:ring-1 focus-visible:ring-hud-accent',
                selected ? 'text-hud-accent' : 'text-hud-ink'
            )}
        >
            <Icon aria-hidden className="size-5 shrink-0" />
            {renaming ? (
                <LayerNameInput
                    name={label}
                    onRename={(name) => actions.update(id, { name })}
                    onClose={() => setRenaming(false)}
                />
            ) : (
                <HudButton
                    aria-current={selected}
                    title={te('layers.select.hint')}
                    onClick={() => tools.select({ layerId: id })}
                    onDoubleClick={() => setRenaming(true)}
                    className="h-8 min-w-0 flex-1 truncate rounded-sm px-1 text-left text-sm"
                >
                    {label}
                </HudButton>
            )}
            <HudButton
                aria-label={te(`layers.start.${start}.name`)}
                title={te(`layers.start.${start}.hint`)}
                onClick={() =>
                    actions.update(id, {
                        start: start === 'auto' ? 'manual' : 'auto',
                    })
                }
                className={cn(
                    'shrink-0 rounded-sm border px-1 text-xs leading-5 uppercase pointer-coarse:min-h-0',
                    start === 'manual'
                        ? 'border-hud-accent/60 text-hud-accent'
                        : 'border-hud-rule text-hud-muted'
                )}
            >
                {te(`layers.start.${start}.short`)}
            </HudButton>
            <HudToolTile
                variant="compact"
                icon={hidden ? MutedEyeOff : Eye}
                label={{
                    name: te(`layers.preview.${preview}.name`),
                    hint: te(`layers.preview.${preview}.hint`),
                }}
                onClick={() => edit.toggleHidden(id)}
            />
            <LayerRowMenu id={id} place={place} actions={actions} />
        </div>
    );
}

function MutedEyeOff({ className }: { className?: string }) {
    return <EyeOff aria-hidden className={cn(className, 'text-hud-muted')} />;
}
