import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export type XpTrack = Pick<RuleSystemDefinition['progression'], 'xpFor'>;

export function levelUpAvailable(
    { xpFor }: XpTrack,
    hero: { level: number; experience: number },
    maxLevel: number
): boolean {
    const next = xpFor?.(hero.level + 1) ?? null;

    return hero.level < maxLevel && next !== null && hero.experience >= next;
}
