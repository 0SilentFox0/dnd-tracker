'use client';

import { type KeyboardEvent, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    ChevronUp,
    Copy,
    Eye,
    EyeOff,
    MoreHorizontal,
    Trash2,
} from 'lucide-react';

import { HudButton } from '@/components/hud';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { layerIcon } from '@/components/show/layer-icon';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

export function LayerRow({
    layer,
    label,
    place,
    selected,
    edit,
}: LayerRowProps) {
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
            {draft === null ? (
                <HudButton
                    aria-current={selected}
                    title={te('layers.select.hint')}
                    onClick={() => tools.select({ layerId: id })}
                    onDoubleClick={() => setDraft(label)}
                    className="h-8 min-w-0 flex-1 truncate rounded-sm px-1 text-left text-sm"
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
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <HudButton
                        aria-label={te('layers.more')}
                        title={te('layers.more')}
                        className="hud-tool-cell pointer-coarse:min-h-0"
                    >
                        <MoreHorizontal aria-hidden />
                    </HudButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem
                        disabled={top}
                        onSelect={() => actions.move(id, place.index + 1)}
                    >
                        <ChevronUp aria-hidden />
                        {te('layers.moveUp.name')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={bottom}
                        onSelect={() => actions.move(id, place.index - 1)}
                    >
                        <ChevronDown aria-hidden />
                        {te('layers.moveDown.name')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => actions.duplicate(id)}>
                        <Copy aria-hidden />
                        {te('layers.duplicate.name')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => actions.remove(id)}
                    >
                        <Trash2 aria-hidden />
                        {te('layers.remove.name')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

function MutedEyeOff({ className }: { className?: string }) {
    return <EyeOff aria-hidden className={cn(className, 'text-hud-muted')} />;
}
