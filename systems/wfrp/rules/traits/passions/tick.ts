import { dynamicTextRef, textRef } from '@/lib/i18n/text-ref';
import { inPlay } from '@/lib/utils/abilities/engine/core/participants';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import { applyWfrpCondition } from '@/systems/wfrp/rules/conditions/apply';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { isFrenzied, nearestFoes } from '@/systems/wfrp/rules/traits/frenzy';
import { isPsychImmune } from '@/systems/wfrp/rules/traits/passions/effects';
import {
    compelTargets,
    groupLabel,
    inGroup,
    norm,
    passionsOf,
} from '@/systems/wfrp/rules/traits/passions/table';
import { selfTest, willTarget } from '@/systems/wfrp/rules/traits/psych-test';
import { psychologyOf } from '@/systems/wfrp/rules/traits/read';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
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
    ctx: { round: number; rules?: Ruleset }
): SystemConditionResult {
    const cleared = ps.map((p) =>
        p.basicInfo.id === id ? withWfrpState(p, { frenzy: undefined }) : p
    );

    const name = cleared.find((p) => p.basicInfo.id === id)?.basicInfo.name;

    const tired = applyWfrpCondition(cleared, id, {
        key: 'fatigued',
        levels: 1,
        round: ctx.round,
        sourceName: name ?? '',
        rules: ctx.rules,
    });

    return {
        participants: tired.participants,
        messages: [
            textRef('battleWfrp.log.frenzyEnd', { name: name ?? '' }),
            ...tired.messages,
        ],
    };
}

/** Round start: Frenzies whose reason is gone end for everyone */
export function wfrpFrenzyRoundStart(
    ps: BattleParticipant[],
    ctx: { round: number; rules?: Ruleset; map?: BattleMapConfig | null }
): SystemConditionResult {
    if (!extendedOf(ctx.rules)) return { participants: ps, messages: [] };

    let participants = ps;

    const messages: LogLine[] = [];

    for (const p of ps)
        if (wfrpState(p).frenzy && frenzyEnds(ps, p, ctx)) {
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
              textRef('battleWfrp.log.frenzyCharge', {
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
        wfrpState(me).frenzy ||
        wfrpState(me).frenzyTried === ctx.round ||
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
        ctx.presetRoll
    );

    const args = { name: me.basicInfo.name, roll: t.roll, target };

    if (!passed)
        return {
            participants: ps.map((p) =>
                p === me ? withWfrpState(p, { frenzyTried: ctx.round }) : p
            ),
            messages: [textRef('battleWfrp.log.frenzyFail', args)],
        };

    const entered = ps.map((p) =>
        p === me
            ? withWfrpState(p, {
                  frenzy: true,
                  frenzyTried: ctx.round,
                  fear: undefined,
              })
            : p
    );

    return {
        participants: entered,
        messages: [
            textRef('battleWfrp.log.frenzyStart', args),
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

    if (wfrpState(me).frenzy) {
        if (!frenzyEnds(ps, me, ctx))
            return { ...none, messages: chargeLine(ps, me, ctx.map) };

        return endFrenzy(ps, id, ctx);
    }

    if (!passionsOf(me).some((x) => x.passion === 'frenzy')) return none;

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

        for (const { passion, group } of passionsOf(tester)) {
            if (!group || passion === 'frenzy') continue;

            const key = `${passion}:${norm(group)}`;

            const current = participants.find((p) => p.basicInfo.id === id)!;

            if (wfrpState(current).psychologyTested?.[key]) continue;

            const isNew = !fresh || fresh.has(id);

            const source = ps.find(
                (o) =>
                    o !== tester &&
                    inPlay(o) &&
                    isHostile(ctx.map, tester, o) &&
                    inGroup(o, group) &&
                    (isNew || !!fresh?.has(o.basicInfo.id)) &&
                    !(passion === 'animosity' && psychologyOf(o).length > 0)
            );

            if (!source) continue;

            const { t, target, passed } = selfTest(current, edition, ctx.rng);

            testerIds.push(id);
            result.messages.push(
                textRef(
                    passed
                        ? 'battleWfrp.log.passionPass'
                        : 'battleWfrp.log.passionFail',
                    {
                        name: tester.basicInfo.name,
                        passion: dynamicTextRef(
                            `battleWfrp.passion.${passion}`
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
                    ? withWfrpState(p, {
                          psychologyTested: {
                              ...wfrpState(p).psychologyTested,
                              [key]: 1,
                          },
                          ...(!passed && {
                              compelled: {
                                  ...wfrpState(p).compelled,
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
        const entries = Object.entries(wfrpState(p).compelled ?? {});

        if (entries.length === 0) continue;

        const id = p.basicInfo.id;

        const kept = { ...wfrpState(p).compelled };

        for (const [key, entry] of entries) {
            if (compelTargets(ps, p, entry.group, ctx.map).length === 0) {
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
            } = selfTest(current, edition, ctx.rng);

            if (calmed) delete kept[key];

            messages.push(
                textRef(
                    calmed
                        ? 'battleWfrp.log.passionCalm'
                        : 'battleWfrp.log.passionRage',
                    {
                        name: p.basicInfo.name,
                        passion: dynamicTextRef('battleWfrp.passion.hatred'),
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
                ? withWfrpState(o, {
                      compelled: Object.keys(kept).length ? kept : undefined,
                  })
                : o
        );
    }

    return { participants, messages };
}
