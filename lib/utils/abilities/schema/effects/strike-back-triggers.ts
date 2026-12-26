import type { Trigger } from '@/lib/utils/abilities/schema/triggers';

/** Only the one who was attacked can answer, and only once the strike is over */
export const allowsStrikeBack = (t: Trigger): boolean =>
    (t.event === 'attack' && t.phase === 'after' && t.role === 'target') ||
    (t.event === 'hit' && t.role === 'target' && t.whose !== 'ally') ||
    (t.event === 'miss' && t.role === 'target');
