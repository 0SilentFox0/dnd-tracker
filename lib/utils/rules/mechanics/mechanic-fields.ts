import { isRecord } from '@/lib/utils/common/records/is-record';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';

// a mechanic has no sheet behind it (pools, rests, class columns) and nobody to roll hidden dice for it
const FORBIDDEN_KEYS = ['perform', 'save', 'saveEnds'];

const FORBIDDEN_KINDS = ['randomOf', 'repeatSave'];

// no rest behind a mechanic, and only granted abilities hear their effect expire
const FORBIDDEN_EVENTS = ['rest', 'effectExpired'];

const FORBIDDEN_LIMITS = [
    'pool',
    'perRest',
    'legendaryCost',
    'chance',
    ...moduleVocab('abilityLimitFlags').map((f) => f.id),
];

/** What a mechanic never takes, for whoever has to tell it in words */
export const MECHANIC_FORBIDDEN = {
    keys: FORBIDDEN_KEYS,
    kinds: FORBIDDEN_KINDS,
    events: FORBIDDEN_EVENTS,
    limits: FORBIDDEN_LIMITS,
};

const isScale = (node: Record<string, unknown>) =>
    typeof node.scale === 'string' && Object.keys(node).length === 1;

const hasForbiddenLimit = (limits: unknown) =>
    isRecord(limits) &&
    FORBIDDEN_LIMITS.some((key) => limits[key] !== undefined);

export function isForbiddenInMechanic(node: unknown): boolean {
    if (Array.isArray(node)) return node.some(isForbiddenInMechanic);

    if (!isRecord(node)) return false;

    return (
        isScale(node) ||
        FORBIDDEN_EVENTS.includes(node.event as string) ||
        FORBIDDEN_KINDS.includes(node.kind as string) ||
        FORBIDDEN_KEYS.some((key) => node[key] !== undefined) ||
        hasForbiddenLimit(node.limits) ||
        Object.values(node).some(isForbiddenInMechanic)
    );
}
