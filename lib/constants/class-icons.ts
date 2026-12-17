import {
    Axe,
    Cog,
    Cross,
    Crosshair,
    Drama,
    Eye,
    Flame,
    GraduationCap,
    Hand,
    Leaf,
    type LucideIcon,
    Music,
    ShieldCheck,
    Sword,
    WandSparkles,
} from 'lucide-react';

import { CLASS_NAMES_UK } from '@/lib/constants/import-aliases/class-names-uk';

const GROUPS: Array<[LucideIcon, keyof typeof CLASS_NAMES_UK]> = [
    [Music, 'bard'],
    [Cross, 'cleric'],
    [Leaf, 'druid'],
    [ShieldCheck, 'paladin'],
    [Crosshair, 'ranger'],
    [WandSparkles, 'wizard'],
    [Flame, 'sorcerer'],
    [Eye, 'warlock'],
    [Drama, 'rogue'],
    [Sword, 'fighter'],
    [Axe, 'barbarian'],
    [Hand, 'monk'],
    [Cog, 'artificer'],
];

const BY_NAME = new Map<string, LucideIcon>(
    GROUPS.flatMap(([icon, en]) =>
        [en, ...CLASS_NAMES_UK[en]].map((n): [string, LucideIcon] => [n, icon])
    )
);

export function classIcon(name: string): LucideIcon {
    return BY_NAME.get(name.trim().toLowerCase()) ?? GraduationCap;
}

export function classGroupIndex(name: string): number {
    const key = name.trim().toLowerCase();

    return GROUPS.findIndex(
        ([, en]) => en === key || CLASS_NAMES_UK[en].some((n) => n === key)
    );
}
