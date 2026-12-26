import type { IconType } from 'react-icons';
import {
    GiBeerStein,
    GiCampfire,
    GiCompass,
    GiCrossedSwords,
    GiDragonHead,
    GiDungeonGate,
    GiForest,
    GiMusicalNotes,
} from 'react-icons/gi';

import {
    type MusicIconKey,
    trackCategoryIconKey,
} from '@/lib/constants/media/music-categories';

const ICONS: Record<MusicIconKey, IconType> = {
    combat: GiCrossedSwords,
    travel: GiCompass,
    town: GiBeerStein,
    dungeon: GiDungeonGate,
    ambient: GiForest,
    boss: GiDragonHead,
    rest: GiCampfire,
    note: GiMusicalNotes,
};

export function TrackCategoryIcon({
    name,
    className,
}: {
    name: string;
    className?: string;
}) {
    const Icon = ICONS[trackCategoryIconKey(name)];

    return <Icon aria-hidden className={className ?? 'size-5'} />;
}
