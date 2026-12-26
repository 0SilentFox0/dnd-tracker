import type { Trigger, TriggerEvent } from '@/lib/utils/abilities/schema/triggers';

const CHECK_EVENTS: ReadonlySet<TriggerEvent> = new Set<TriggerEvent>([
    'battleStart',
    'roundStart',
    'roundEnd',
    'turnStart',
    'turnEnd',
    'attack',
    'hit',
    'miss',
    'damageTaken',
    'healed',
    'saveResolved',
    'moved',
    'kill',
    'effectExpired',
    'spellCast',
    'action',
    'bonusAction',
]);

export const eventAllowsCheck = (event: TriggerEvent): boolean =>
    CHECK_EVENTS.has(event);

/** A check needs a trigger whose result nothing waits for in the middle of an action */
export const allowsCheck = (t: Trigger): boolean =>
    eventAllowsCheck(t.event) &&
    (!(t.event === 'attack' || t.event === 'spellCast') || t.phase === 'after');

/** The turn has already moved on here, so nobody can be waited for */
export const allowsOnlyAutoCheck = (t: Trigger): boolean =>
    t.event === 'turnEnd' || t.event === 'roundEnd';
