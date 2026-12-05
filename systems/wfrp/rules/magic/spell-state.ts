import { isRecord } from '@/lib/utils/common/is-record';

export interface WfrpRoundTest {
    test: string;
    difficulty?: string;
    at: 'roundStart' | 'roundEnd';
    onFail: 'loseTurn' | { condition: string; levels?: number };
}

/** Rules a spell attached to one condition of the bearer; erased with the condition */
export interface WfrpConditionRule {
    endTest?: string;
    lock?: true;
    roundTest?: WfrpRoundTest;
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

    const rule: WfrpConditionRule = {
        ...(str(raw.endTest) && { endTest: raw.endTest }),
        ...(raw.lock === true && { lock: true as const }),
        ...(isRecord(rt) &&
            str(rt.test) &&
            (rt.at === 'roundStart' || rt.at === 'roundEnd') &&
            (rt.onFail === 'loseTurn' ||
                (isRecord(rt.onFail) && str(rt.onFail.condition))) && {
                roundTest: {
                    test: rt.test,
                    ...(str(rt.difficulty) && { difficulty: rt.difficulty }),
                    at: rt.at,
                    onFail:
                        rt.onFail === 'loseTurn'
                            ? ('loseTurn' as const)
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

export function readSpellState(raw: Record<string, unknown>): {
    conditionRules?: WfrpConditionRules;
} {
    if (!isRecord(raw.conditionRules)) return {};

    const rules = Object.fromEntries(
        Object.entries(raw.conditionRules).flatMap(([k, v]) => {
            const rule = readRule(v);

            return rule ? [[k, rule]] : [];
        })
    );

    return Object.keys(rules).length > 0 ? { conditionRules: rules } : {};
}
