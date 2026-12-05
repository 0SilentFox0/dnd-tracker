import { healCritWounds } from '../combat/critical';
import { AILMENTS_MAX } from '../downtime/types';
import { wfrpState, withWfrpState } from '../state';
import { wfrpResistTest } from './resist-test';
import { mergePending, type WfrpPending } from './spell-state';

import { ParticipantSourceType } from '@/lib/constants/battle';
import {
    replaceParticipant,
    roundsValue,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import {
    WfrpAilmentSchema,
    WfrpCorruptionSchema,
    WfrpCritSchema,
} from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface BodyCtx {
    casterId?: string;
    targetIds: readonly string[];
    woundedIds?: readonly string[];
    sl: number;
    round: number;
    rules?: Ruleset;
    rng?: Rng;
    map?: BattleMapConfig | null;
}

const BODY_SCHEMAS = [WfrpCritSchema, WfrpCorruptionSchema, WfrpAilmentSchema];

const withPending = (p: BattleParticipant, add: WfrpPending): BattleParticipant =>
    withWfrpState(p, { pending: mergePending(wfrpState(p).pending ?? {}, add) });

const bonusFor = (base: number, perSl: number | undefined, sl: number) =>
    base + (perSl ? Math.sign(base) * Math.floor(Math.max(0, sl) / perSl) : 0);

/** The target keeps out of the effect by passing its test; no test, caster or rules means no roll */
function resisted(
    effect: { test?: { test: string; difficulty?: string } },
    target: BattleParticipant,
    ps: BattleParticipant[],
    ctx: BodyCtx,
    lines: LogLine[]
): boolean {
    const caster = ps.find((p) => p.basicInfo.id === ctx.casterId);

    if (!effect.test || !caster || !ctx.rules || !ctx.rng) return false;

    const r = wfrpResistTest({
        target,
        caster,
        participants: ps,
        test: effect.test.test,
        difficulty: effect.test.difficulty,
        castSl: ctx.sl,
        rules: ctx.rules,
        map: ctx.map,
        rng: ctx.rng,
    });

    lines.push(...r.lines);

    return r.passed;
}

function stabilise(
    p: BattleParticipant,
    rounds: Parameters<typeof roundsValue>[0],
    ctx: BodyCtx,
    caster: BattleParticipant | undefined
): BattleParticipant {
    const n = roundsValue(rounds, caster ?? p, ctx.rng);

    return withWfrpState(p, { stabilisedUntil: ctx.round + n });
}

function applyOne(
    ps: BattleParticipant[],
    effect: unknown,
    ctx: BodyCtx,
    lines: LogLine[]
): BattleParticipant[] {
    const crit = WfrpCritSchema.safeParse(effect);

    const corruption = WfrpCorruptionSchema.safeParse(effect);

    const ailment = WfrpAilmentSchema.safeParse(effect);

    const caster = ps.find((p) => p.basicInfo.id === ctx.casterId);

    let participants = ps;

    for (const id of new Set(ctx.targetIds)) {
        const target = participants.find((p) => p.basicInfo.id === id);

        if (!target) continue;

        const name = target.basicInfo.name;

        let next = target;

        if (crit.success) {
            const e = crit.data;

            if (e.op === 'heal') {
                const n = bonusFor(e.count ?? 1, e.perSl, ctx.sl);

                next = healCritWounds(target, n);

                lines.push(textRef('battleWfrp.log.critHealed', { target: name, count: n }));
            } else if (e.rounds) {
                next = stabilise(target, e.rounds, ctx, caster);

                lines.push(textRef('battleWfrp.log.stabilised', { target: name }));
            }
        } else if (corruption.success) {
            const e = corruption.data;

            if (resisted(e, target, participants, ctx, lines)) continue;

            const delta = bonusFor(e.delta, e.perSl, ctx.sl);

            next = withPending(target, { corruption: delta });

            lines.push(textRef('battleWfrp.log.pendingCorruption', { target: name, delta }));
        } else if (ailment.success) {
            const e = ailment.data;

            if (e.when === 'wounded' && !ctx.woundedIds?.includes(id)) continue;

            if (resisted(e, target, participants, ctx, lines)) continue;

            if (target.basicInfo.sourceType !== ParticipantSourceType.CHARACTER) {
                lines.push(
                    textRef('battleWfrp.log.ailmentNpc', {
                        target: name,
                        ailment: e.ailment,
                        op: e.op,
                    })
                );

                continue;
            }

            if ((wfrpState(target).pending?.ailments?.length ?? 0) >= AILMENTS_MAX)
                continue;

            next = withPending(target, {
                ailments: [
                    {
                        kind: e.ailment,
                        op: e.op,
                        ...(e.label && { label: e.label }),
                    },
                ],
            });

            lines.push(
                textRef('battleWfrp.log.pendingAilment', {
                    target: name,
                    ailment: e.ailment,
                    op: e.op,
                })
            );
        }

        if (next !== target) participants = replaceParticipant(participants, next);
    }

    return participants;
}

/** Crit, corruption and ailment effects of a cast; corruption and ailments queue on the participant, the sheet is never written in battle */
export function applyWfrpBodyEffects(
    ps: BattleParticipant[],
    effects: readonly { kind: string }[],
    ctx: BodyCtx
): SystemConditionResult {
    const lines: LogLine[] = [];

    let participants = ps;

    for (const e of effects)
        if (BODY_SCHEMAS.some((s) => s.safeParse(e).success))
            participants = applyOne(participants, e, ctx, lines);

    return { participants, messages: lines };
}
