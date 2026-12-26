import type { HeroRole } from '@/types/characters/roster';

export const roleLabel = ({ name, level }: HeroRole): string =>
    `${name} ${level}`;
