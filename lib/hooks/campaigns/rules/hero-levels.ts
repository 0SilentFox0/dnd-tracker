import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';

export const HERO_LEVELS = Array.from(
    { length: MAX_CLASS_LEVEL },
    (_, i) => i + 1
);
