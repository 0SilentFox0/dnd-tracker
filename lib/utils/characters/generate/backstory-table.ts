import type { HeroKind } from '@/lib/constants/characters/hero-kinds';

export interface BackstoryTable {
    origin: Array<(c: { name: string; place: string }) => string>;
    turn: Record<HeroKind, string[]>;
    drive: string[];
    mainGoals: string[];
    personalGoals: string[];
    place: (raceName: string) => string;
}
