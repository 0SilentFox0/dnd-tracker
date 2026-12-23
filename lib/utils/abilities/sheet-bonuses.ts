import type { Ability } from './schema';

export const unconditionalPassives = (abilities: Ability[]) =>
    abilities.filter((a) => a.trigger.event === 'passive' && !a.condition);
