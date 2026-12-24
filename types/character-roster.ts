import type { CharacterTypeValue } from '@/lib/constants/characters';

export interface RosterHero {
    id: string;
    name: string;
    avatar: string | null;
    type: CharacterTypeValue;
    equipped: Record<string, { id: string; name: string; gear?: true }>;
}
