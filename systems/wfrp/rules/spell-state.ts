import { clamp } from '@/lib/utils/common/clamp';
import { isRecord } from '@/lib/utils/common/records/is-record';

interface WfrpRoundTest {
    test: string;
    difficulty?: string;
    at: 'roundStart' | 'roundEnd';
    onFail: 'loseTurn' | { condition: string; levels?: number } | { pending: number };
}

export interface WfrpMoveTest {
    test: string;
    difficulty?: string;
    onFail: { condition: string; levels?: number };
}

export interface WfrpPendingAilment {
    kind: 'festering' | 'disease';
    op: 'inflict' | 'cure';
    label?: string;
}

/** Corruption and ailments a battle earned; written to `resources.wfrpPending` and settled on the sheet */
export interface WfrpPending {
    corruption?: number;
    ailments?: WfrpPendingAilment[];
}

export const AILMENTS_MAX = 20;

const QUEUE_BOUND = 99;

/** The resources schema drops a queue value beyond this bound */
const clampQueue = (n: number) => clamp(n, -QUEUE_BOUND, QUEUE_BOUND);

const readAilment = (a: unknown): WfrpPendingAilment[] =>
    isRecord(a) &&
    (a.kind === 'festering' || a.kind === 'disease') &&
    (a.op === 'inflict' || a.op === 'cure')
        ? [
              {
                  kind: a.kind,
                  op: a.op,
                  ...(typeof a.label === 'string' && { label: a.label.slice(0, 60) }),
              },
          ]
        : [];

export function readPending(raw: unknown): WfrpPending {
    if (!isRecord(raw)) return {};

    const ailments = Array.isArray(raw.ailments)
        ? raw.ailments.flatMap(readAilment).slice(0, AILMENTS_MAX)
        : [];

    return {
        ...(typeof raw.corruption === 'number' &&
            Number.isInteger(raw.corruption) &&
            raw.corruption !== 0 && { corruption: clampQueue(raw.corruption) }),
        ...(ailments.length > 0 && { ailments }),
    };
}

export const pendingOf = (
    resources: Record<string, unknown> | null | undefined
): WfrpPending => readPending(resources?.wfrpPending);

export const pickPending = (
    { corruption, ailments }: WfrpPending,
    parts: readonly (keyof WfrpPending)[] = []
): WfrpPending => ({
    ...(parts.includes('corruption') &&
        corruption !== undefined && { corruption }),
    ...(parts.includes('ailments') && ailments && { ailments }),
});

export const isPendingEmpty = (p: WfrpPending): boolean =>
    p.corruption === undefined && !p.ailments?.length;

export function mergePending(a: WfrpPending, b: WfrpPending): WfrpPending {
    const corruption = clampQueue((a.corruption ?? 0) + (b.corruption ?? 0));

    const ailments = [...(a.ailments ?? []), ...(b.ailments ?? [])].slice(0, AILMENTS_MAX);

    return {
        ...(corruption !== 0 && { corruption }),
        ...(ailments.length > 0 && { ailments }),
    };
}

const sameAilment = (a: WfrpPendingAilment, b: WfrpPendingAilment) =>
    a.kind === b.kind && a.op === b.op && a.label === b.label;

/** Never past zero, or past `floor`: the opposite-sign corruption queued before `what`; `missing` is no longer there */
export function takePending(
    from: WfrpPending,
    what: WfrpPending,
    floor = 0
): { left: WfrpPending; missing: WfrpPending } {
    const wanted = what.corruption ?? 0;

    const room = (from.corruption ?? 0) - floor;

    const taken =
        wanted > 0 ? clamp(room, 0, wanted) : clamp(room, wanted, 0);

    const left = [...(from.ailments ?? [])];

    const missing = (what.ailments ?? []).filter((ailment) => {
        const at = left.findLastIndex((a) => sameAilment(a, ailment));

        if (at >= 0) left.splice(at, 1);

        return at < 0;
    });

    return {
        left: readPending({
            corruption: (from.corruption ?? 0) - taken,
            ailments: left,
        }),
        missing: readPending({
            corruption: wanted - taken,
            ailments: missing,
        }),
    };
}

export interface WfrpSpellState {
    /** Spell rules attached to the bearer's conditions, by condition key */
    conditionRules?: WfrpConditionRules;
    /** Round until which the death timer of a stabilised fighter stands still */
    stabilisedUntil?: number;
    /** Corruption and ailments earned in this battle */
    pending?: WfrpPending;
}

/** Rules a spell attached to one condition of the bearer; erased with the condition */
export interface WfrpConditionRule {
    endTest?: string;
    lock?: true;
    roundTest?: WfrpRoundTest;
    moveTest?: WfrpMoveTest;
    then?: { condition: string; levels?: number; rounds?: number };
    /** Round from which `then` may fire */
    untilRound?: number;
}

export type WfrpConditionRules = Partial<Record<string, WfrpConditionRule>>;

const str = (v: unknown): v is string => typeof v === 'string' && v !== '';

const num = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);

function readRule(raw: unknown): WfrpConditionRule | undefined {
    if (!isRecord(raw)) return undefined;

    const rt = raw.roundTest;

    const then = raw.then;

    const mt = raw.moveTest;

    const rule: WfrpConditionRule = {
        ...(str(raw.endTest) && { endTest: raw.endTest }),
        ...(raw.lock === true && { lock: true as const }),
        ...(isRecord(rt) &&
            str(rt.test) &&
            (rt.at === 'roundStart' || rt.at === 'roundEnd') &&
            (rt.onFail === 'loseTurn' ||
                (isRecord(rt.onFail) &&
                    (str(rt.onFail.condition) || num(rt.onFail.pending)))) && {
                roundTest: {
                    test: rt.test,
                    ...(str(rt.difficulty) && { difficulty: rt.difficulty }),
                    at: rt.at,
                    onFail:
                        rt.onFail === 'loseTurn'
                            ? ('loseTurn' as const)
                            : num((rt.onFail as { pending?: unknown }).pending)
                              ? {
                                    pending: (rt.onFail as { pending: number })
                                        .pending,
                                }
                              : {
                                  condition: (rt.onFail as { condition: string })
                                      .condition,
                                  ...(num((rt.onFail as { levels?: unknown }).levels) && {
                                      levels: (rt.onFail as { levels: number })
                                          .levels,
                                  }),
                              },
                },
            }),
        ...(isRecord(mt) &&
            str(mt.test) &&
            isRecord(mt.onFail) &&
            str(mt.onFail.condition) && {
                moveTest: {
                    test: mt.test,
                    ...(str(mt.difficulty) && { difficulty: mt.difficulty }),
                    onFail: {
                        condition: mt.onFail.condition,
                        ...(num(mt.onFail.levels) && { levels: mt.onFail.levels }),
                    },
                },
            }),
        ...(isRecord(then) &&
            str(then.condition) && {
                then: {
                    condition: then.condition,
                    ...(num(then.levels) && { levels: then.levels }),
                    ...(num(then.rounds) && { rounds: then.rounds }),
                },
            }),
        ...(num(raw.untilRound) && { untilRound: raw.untilRound }),
    };

    return Object.keys(rule).length > 0 ? rule : undefined;
}

export function readSpellState(raw: Record<string, unknown>): WfrpSpellState {
    const rules = isRecord(raw.conditionRules)
        ? Object.fromEntries(
              Object.entries(raw.conditionRules).flatMap(([k, v]) => {
                  const rule = readRule(v);

                  return rule ? [[k, rule]] : [];
              })
          )
        : {};

    const pending = readPending(raw.pending);

    return {
        ...(Object.keys(rules).length > 0 && { conditionRules: rules }),
        ...(num(raw.stabilisedUntil) && { stabilisedUntil: raw.stabilisedUntil }),
        ...(!isPendingEmpty(pending) && { pending }),
    };
}
