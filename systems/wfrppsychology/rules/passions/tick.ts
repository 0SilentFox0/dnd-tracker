import {
    dynamicTextRef,
    inPlay,
    isHostile,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    applyWfrpCondition,
    conditionLevel,
    editionOf,
    groupLabel,
    isPsychImmune,
    norm,
    psychologyOf,
    selfTest,
    willTarget,
} from '@/systems/wfrp/rules/public';
import { isFrenzied, nearestFoes } from '@/systems/wfrppsychology/rules/frenzy';
import {
    compelTargets,
    passionsOf,
} from '@/systems/wfrppsychology/rules/passions/table';
import {
    psychologyState,
    withPsychologyState,
} from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

const extendedOf = (rules?: Ruleset) =>
    editionOf(rules).psychologyModel === 'extended';

function frenzyEnds(
    ps: BattleParticipant[],
    p: BattleParticipant,
    ctx: { map?: BattleMapConfig | null }
): boolean {
    return (
        !inPlay(p) ||
        conditionLevel(p, 'stunned') > 0 ||
        !ps.some((o) => inPlay(o) && isHostile(ctx.map, p, o))
    );
}

/** Frenzy over (nobody left to fight, Stunned, down): the fighter becomes Fatigued (p184) */
function endFrenzy(
    ps: BattleParticipant[],
    id: string,
    ctx: { round: number; rules?: Ruleset; rng?: Rng }
): SystemConditionResult {
    const cleared = ps.map((p) =>
        p.basicInfo.id === id
            ? withPsychologyState(p, { frenzy: undefined })
            : p
    );

    const name = cleared.find((p) => p.basicInfo.id === id)?.basicInfo.name;

    const tired = applyWfrpCondition(cleared, id, {
        rng: ctx.rng,
        key: 'fatigued',
        levels: 1,
        round: ctx.round,
        sourceName: name ?? '',
        rules: ctx.rules,
    });

    return {
        participants: tired.participants,
        messages: [
            textRef('wfrpPsychology.log.frenzyEnd', { name: name ?? '' }),
            ...tired.messages,
        ],
    };
}

/** Round start: Frenzies whose reason is gone end for everyone */
export function wfrpFrenzyRoundStart(
    ps: BattleParticipant[],
    ctx: {
        round: number;
        rules?: Ruleset;
        map?: BattleMapConfig | null;
        rng?: Rng;
    }
): SystemConditionResult {
    if (!extendedOf(ctx.rules)) return { participants: ps, messages: [] };

    let participants = ps;

    const messages: LogLine[] = [];

    for (const p of ps)
        if (psychologyState(p).frenzy && frenzyEnds(ps, p, ctx)) {
            const r = endFrenzy(participants, p.basicInfo.id, ctx);

            participants = r.participants;
            messages.push(...r.messages);
        }

    return { participants, messages };
}

/** The nearest foe a Frenzied fighter must charge, as a log line for the GM (p184) */
const chargeLine = (
    ps: BattleParticipant[],
    me: BattleParticipant,
    map?: BattleMapConfig | null
): LogLine[] => {
    const foe = nearestFoes(ps, me, map)[0];

    return foe
        ? [
              textRef('wfrpPsychology.log.frenzyCharge', {
                  name: me.basicInfo.name,
                  foe: foe.basicInfo.name,
              }),
          ]
        : [];
};

/** A Willpower test to enter a Frenzy (p184): one try per turn, blocked by Stunned, a calm field or being down */
export function tryEnterFrenzy(
    ps: BattleParticipant[],
    id: string,
    ctx: {
        round: number;
        rng: Rng;
        rules?: Ruleset;
        map?: BattleMapConfig | null;
        presetRoll?: number;
    }
): SystemConditionResult | null {
    const me = ps.find((p) => p.basicInfo.id === id);

    if (
        !me ||
        !extendedOf(ctx.rules) ||
        psychologyState(me).frenzy ||
        psychologyState(me).frenzyTried === ctx.round ||
        !inPlay(me) ||
        conditionLevel(me, 'stunned') > 0 ||
        !ps.some((o) => inPlay(o) && isHostile(ctx.map, me, o))
    )
        return null;

    const { t, target, passed } = selfTest(
        me,
        editionOf(ctx.rules),
        ctx.rng,
        willTarget(me),
        ctx.presetRoll,
        { characteristic: 'wp' },
        ps
    );

    const args = { name: me.basicInfo.name, roll: t.roll, target };

    if (!passed)
        return {
            participants: ps.map((p) =>
                p === me
                    ? withPsychologyState(p, { frenzyTried: ctx.round })
                    : p
            ),
            messages: [textRef('wfrpPsychology.log.frenzyFail', args)],
        };

    const entered = ps.map((p) =>
        p === me
            ? withPsychologyState(p, {
                  frenzy: true,
                  frenzyTried: ctx.round,
                  fear: undefined,
              })
            : p
    );

    return {
        participants: entered,
        messages: [
            textRef('wfrpPsychology.log.frenzyStart', args),
            ...chargeLine(
                entered,
                entered.find((p) => p.basicInfo.id === id)!,
                ctx.map
            ),
        ],
    };
}

/** Own turn start: an ended Frenzy is paid for, a running one reminds whom to charge, a Frenzy-trait holder tries to enter one (p184) */
export function wfrpFrenzyTurnStart(
    ps: BattleParticipant[],
    id: string,
    ctx: {
        round: number;
        rng: Rng;
        rules?: Ruleset;
        map?: BattleMapConfig | null;
    }
): SystemConditionResult {
    const none = { participants: ps, messages: [] as LogLine[] };

    const me = ps.find((p) => p.basicInfo.id === id);

    if (!me || !extendedOf(ctx.rules)) return none;

    if (psychologyState(me).frenzy) {
        if (!frenzyEnds(ps, me, ctx))
            return { ...none, messages: chargeLine(ps, me, ctx.map) };

        return endFrenzy(ps, id, ctx);
    }

    if (!passionsOf(me, ps).some((x) => x.passion === 'frenzy')) return none;

    return tryEnterFrenzy(ps, id, ctx) ?? none;
}

/** Meeting a hated or disliked group: one Psychology test per group and encounter (p183-184) */
export function wfrpPassionsJoin(
    ps: BattleParticipant[],
    ctx: {
        round: number;
        rng: Rng;
        rules?: Ruleset;
        map?: BattleMapConfig | null;
        newcomerIds?: readonly string[];
    }
): SystemConditionResult & { testerIds: string[] } {
    const result = { participants: ps, messages: [] as LogLine[] };

    const testerIds: string[] = [];

    if (!extendedOf(ctx.rules)) return { ...result, testerIds };

    const edition = editionOf(ctx.rules);

    const fresh = ctx.newcomerIds ? new Set(ctx.newcomerIds) : null;

    let participants = ps;

    for (const tester of ps) {
        const id = tester.basicInfo.id;

        if (
            !inPlay(tester) ||
            isFrenzied(tester) ||
            isPsychImmune(ps, id, ctx.rules)
        )
            continue;

        for (const { passion, group } of passionsOf(tester, ps)) {
            if (!group || passion === 'frenzy') continue;

            const key = `${passion}:${norm(group)}`;

            const current = participants.find((p) => p.basicInfo.id === id)!;

            if (psychologyState(current).psychologyTested?.[key]) continue;

            const isNew = !fresh || fresh.has(id);

            const source = compelTargets(
                ps,
                tester,
                { group, kind: passion },
                ctx.map
            ).find(
                (o) =>
                    (isNew || !!fresh?.has(o.basicInfo.id)) &&
                    !(passion === 'animosity' && psychologyOf(o).length > 0)
            );

            if (!source) continue;

            const { t, target, passed } = selfTest(
                current,
                edition,
                ctx.rng,
                undefined,
                undefined,
                undefined,
                participants
            );

            testerIds.push(id);
            result.messages.push(
                textRef(
                    passed
                        ? 'wfrpPsychology.log.passionPass'
                        : 'wfrpPsychology.log.passionFail',
                    {
                        name: tester.basicInfo.name,
                        passion: dynamicTextRef(
                            `wfrpPsychology.passion.${passion}`
                        ),
                        group: groupLabel(group),
                        source: source.basicInfo.name,
                        roll: t.roll,
                        target,
                        sl: t.sl,
                    }
                )
            );

            participants = participants.map((p) =>
                p.basicInfo.id === id
                    ? withPsychologyState(p, {
                          psychologyTested: {
                              ...psychologyState(p).psychologyTested,
                              [key]: 1,
                          },
                          ...(!passed && {
                              compelled: {
                                  ...psychologyState(p).compelled,
                                  [key]: {
                                      group,
                                      round: ctx.round,
                                      ...(passion === 'animosity' && {
                                          kind: 'animosity' as const,
                                      }),
                                  },
                              },
                          }),
                      })
                    : p
            );
        }
    }

    return { ...result, participants, testerIds };
}

/** Round start: a fighter still in the grip of Hatred may restrain itself with a new test at the end of each round after the first, i.e. from the start of the round after next (p184) */
export function wfrpPassionsRoundStart(
    ps: BattleParticipant[],
    ctx: {
        round: number;
        rng: Rng;
        rules?: Ruleset;
        map?: BattleMapConfig | null;
    }
): SystemConditionResult {
    const messages: LogLine[] = [];

    if (!extendedOf(ctx.rules)) return { participants: ps, messages };

    const edition = editionOf(ctx.rules);

    let participants = ps;

    for (const p of ps) {
        const entries = Object.entries(psychologyState(p).compelled ?? {});

        if (entries.length === 0) continue;

        const id = p.basicInfo.id;

        const kept = { ...psychologyState(p).compelled };

        for (const [key, entry] of entries) {
            if (compelTargets(ps, p, entry, ctx.map).length === 0) {
                delete kept[key];
                continue;
            }

            if (entry.kind === 'animosity' || ctx.round < entry.round + 2)
                continue;

            const current = participants.find((o) => o.basicInfo.id === id)!;

            const {
                t,
                target,
                passed: calmed,
            } = selfTest(
                current,
                edition,
                ctx.rng,
                undefined,
                undefined,
                undefined,
                participants
            );

            if (calmed) delete kept[key];

            messages.push(
                textRef(
                    calmed
                        ? 'wfrpPsychology.log.passionCalm'
                        : 'wfrpPsychology.log.passionRage',
                    {
                        name: p.basicInfo.name,
                        passion: dynamicTextRef(
                            'wfrpPsychology.passion.hatred'
                        ),
                        group: groupLabel(entry.group),
                        roll: t.roll,
                        target,
                        sl: t.sl,
                    }
                )
            );
        }

        participants = participants.map((o) =>
            o.basicInfo.id === id
                ? withPsychologyState(o, {
                      compelled: Object.keys(kept).length ? kept : undefined,
                  })
                : o
        );
    }

    return { participants, messages };
}
