'use client';

import { useTranslations } from 'next-intl';
import { Eye } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { ToolPopover } from '@/components/world/nav/ToolButton';
import { type RosterHero, VIEW_HOTKEYS } from '@/lib/hooks/world';
import { cn } from '@/lib/utils';

interface HeroEyesSelectProps {
    heroes: RosterHero[];
    value: string | null;
    onChange(heroId: string | null): void;
}

export function HeroEyesSelect({
    heroes,
    value,
    onChange,
}: HeroEyesSelectProps) {
    const t = useTranslations('world.eyes');

    const tips = useTranslations('world.viewControls.tips');

    const options = [
        { id: null, name: t('dm') },
        ...heroes.map((h) => ({ id: h.id, name: h.name })),
    ];

    return (
        <span data-slot="world-hero-eyes" className="inline-flex">
            <ToolPopover
                label={t('label')}
                Icon={Eye}
                active={value !== null}
                hint={{ hotkey: VIEW_HOTKEYS.eyes, tip: tips('eyes') }}
            >
                <div role="radiogroup" aria-label={t('label')} className="grid">
                    {options.map(({ id, name }) => (
                        <HudButton
                            key={id ?? 'dm'}
                            role="radio"
                            aria-checked={id === value}
                            onClick={() => onChange(id)}
                            className={cn(
                                'min-h-9 truncate rounded-md px-2 text-left text-sm hover:bg-hud-raised',
                                id === value && 'text-hud-accent-fg'
                            )}
                        >
                            {name}
                        </HudButton>
                    ))}
                </div>
            </ToolPopover>
        </span>
    );
}
