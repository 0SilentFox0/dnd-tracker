import type { HeroRole } from '@/types/character-roster';

export const roleLabel = ({ name, level }: HeroRole): string =>
    `${name} ${level}`;
