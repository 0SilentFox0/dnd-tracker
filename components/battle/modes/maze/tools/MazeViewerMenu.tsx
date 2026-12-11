'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Eye } from 'lucide-react';

import { HudButton, HudIconButton } from '@/components/hud';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import type { MazeTools } from '@/lib/hooks/battle/modes/maze';
import { cn } from '@/lib/utils';

export function MazeViewerMenu({
    asHero,
    heroes,
}: Pick<MazeTools, 'asHero'> & { heroes: MazeTools['state']['heroes'] }) {
    const t = useTranslations('battleDm.maze.toolbar');

    const [open, setOpen] = useState(false);

    const options = [
        { id: null, name: t('asHeroOff') },
        ...heroes.map((h) => ({ id: h.id, name: h.name })),
    ];

    const active = asHero.id !== null;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <HudIconButton
                    aria-label={t('asHero')}
                    title={t('asHero')}
                    aria-pressed={active}
                    className={cn(
                        'shrink-0 rounded-lg border pointer-coarse:min-h-8 pointer-coarse:min-w-8',
                        active
                            ? 'border-hud-accent bg-hud-accent text-hud-accent-ink'
                            : 'border-transparent bg-[color-mix(in_srgb,var(--hud-bone)_5%,transparent)] text-[var(--ink)]'
                    )}
                >
                    <Eye aria-hidden className="size-4" />
                </HudIconButton>
            </PopoverTrigger>
            <PopoverContent
                side="right"
                align="end"
                collisionPadding={8}
                className="flex max-h-[60vh] w-44 flex-col gap-0.5 overflow-y-auto p-1"
            >
                {options.map(({ id, name }) => (
                    <HudButton
                        key={id ?? 'off'}
                        aria-pressed={asHero.id === id}
                        onClick={() => {
                            asHero.set(id);
                            setOpen(false);
                        }}
                        className={cn(
                            'truncate rounded-lg px-2 py-1.5 text-left text-xs hover:bg-white/10',
                            asHero.id === id && 'bg-hud-accent text-hud-accent-ink'
                        )}
                    >
                        {name}
                    </HudButton>
                ))}
            </PopoverContent>
        </Popover>
    );
}
