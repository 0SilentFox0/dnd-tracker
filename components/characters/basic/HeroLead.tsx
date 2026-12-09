'use client';

import { useState } from 'react';

import { PortraitDialog } from '@/components/character-profile/sheet/PortraitDialog';
import { SheetBanner } from '@/components/character-profile/sheet/SheetBanner';

interface HeroLeadProps {
    hero: { name: string; avatar: string; race: string };
    races: { name: string; color?: string | null; icon?: string | null }[];
    onAvatar: (value: string) => void;
}

export function HeroLead({ hero, races, onAvatar }: HeroLeadProps) {
    const [open, setOpen] = useState(false);

    const race = races.find((r) => r.name === hero.race);

    return (
        <>
            <SheetBanner
                hero={{
                    name: hero.name,
                    avatar: hero.avatar || null,
                    raceColor: race?.color ?? null,
                    raceIcon: race?.icon ?? null,
                    race: hero.race,
                }}
                onPortrait={() => setOpen(true)}
            />
            <PortraitDialog
                open={open}
                onOpenChange={setOpen}
                value={hero.avatar}
                onChange={onAvatar}
                name={hero.name}
            />
        </>
    );
}
