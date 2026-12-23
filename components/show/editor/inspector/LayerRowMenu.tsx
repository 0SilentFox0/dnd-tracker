'use client';

import { useTranslations } from 'next-intl';
import {
    ChevronDown,
    ChevronUp,
    Copy,
    MoreHorizontal,
    Trash2,
} from 'lucide-react';

import { HudButton } from '@/components/hud';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { LayerEditing } from '@/lib/hooks/show';

export function LayerRowMenu({
    id,
    place: { index, count },
    actions,
}: {
    id: string;
    place: { index: number; count: number };
    actions: LayerEditing['actions'];
}) {
    const te = useTranslations('showEditor');

    return (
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
                    disabled={index === count - 1}
                    onSelect={() => actions.move(id, index + 1)}
                >
                    <ChevronUp aria-hidden />
                    {te('layers.moveUp.name')}
                </DropdownMenuItem>
                <DropdownMenuItem
                    disabled={index === 0}
                    onSelect={() => actions.move(id, index - 1)}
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
    );
}
