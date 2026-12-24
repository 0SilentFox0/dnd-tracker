import type { Ruleset } from '@/lib/utils/battle/kit';
import { metaOf } from '@/lib/utils/rules/systems/meta';

/** Follows from what the campaign plays, never from a house rule such as `criticals.doubleDice` */
export const d20CanonDamage = ({ system }: Pick<Ruleset, 'system'>): boolean =>
    !metaOf(system.key)?.preset?.percentDamage;
