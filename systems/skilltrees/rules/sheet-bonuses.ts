import type { Ability } from '@/lib/utils/battle/kit';

export const unconditionalPassives = (abilities: Ability[]) =>
    abilities.filter((a) => a.trigger.event === 'passive' && !a.condition);
