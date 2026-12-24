import { healCritWounds } from '../combat/critical';
import { participantChars, participantStats } from '../combat/participant';
import { AILMENTS_MAX } from '../downtime/types';
import { wfrpResistTest } from '../percentile/resist-test';
import { skillDef } from '../skills/catalog';
import { wfrpState, withWfrpState } from '../state';
import { applyCasterCost } from './caster-cost';
import { mergePending, type WfrpPending } from './spell-state';

import { ParticipantSourceType } from '@/lib/constants/battle';
import {
    replaceParticipant,
    roundsValue,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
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
    /** Items a cleanse in the same cast already removed; a cure shares the spell's budget */
    itemsSpent?: number;
    sl: number;
    round: number;
    rules?: Ruleset;
    rng?: Rng;
    map?: BattleMapConfig | null;
}

const BODY_SCHEMAS = [WfrpCritSchema, WfrpCorruptionSchema, WfrpAilmentSchema];

const withPending = (p: BattleParticipant, add: WfrpPending): BattleParticipant =>
    withWfrpState(p, { pending: mergePending(wfrpState(p).pending ?? {}, add) });

/** Diseases the participant had at battle start that no queued cure has claimed yet; a snapshot without the count (legacy) is not capped */
const diseasesLeft = (p: BattleParticipant, requested: number): number => {
    const known = participantStats(p)?.diseases;

    if (known === undefined) return requested;

    const claimed = (wfrpState(p).pending?.ailments ?? []).filter(
        (a) => a.kind === 'disease' && a.op === 'cure'
    ).length;

    return clamp(known - claimed, 0, requested);
};

const bonusFor = (base: number, perSl: number | undefined, sl: number) =>
    base + (perSl ? Math.sign(base) * Math.floor(Math.max(0, sl) / perSl) : 0);

/** A grouped skill such as channelling is rolled on the caster's best trained specialisation */
function casterSkillKey(
    key: string,
    caster: BattleParticipant,
    ps: BattleParticipant[]
): string {
    if (key.includes(':') || skillDef(key)?.spec === 'none') return key;

    const adv = participantChars(caster, ps).skillAdvances;

    const best = Object.entries(adv)
        .filter(([k]) => k.startsWith(`${key}:`))
        .sort((a, b) => b[1] - a[1])[0];

    return best ? best[0] : key;
}

/** True when the effect goes ahead: a `by: caster` test is rolled by the caster, otherwise the target keeps out of it by passing its own */
function gateEffect(
    effect: { test?: { test: string; difficulty?: string; by?: 'caster' } },
    target: BattleParticipant,
    ps: BattleParticipant[],
    ctx: BodyCtx,
    lines: LogLine[]
): boolean {
    const caster = ps.find((p) => p.basicInfo.id === ctx.casterId);

    if (!effect.test) return true;

    if (!caster || !ctx.rules || !ctx.rng) return effect.test.by !== 'caster';

    const byCaster = effect.test.by === 'caster';

    const r = wfrpResistTest({
        target: byCaster ? caster : target,
        caster,
        participants: ps,
        test: byCaster ? casterSkillKey(effect.test.test, caster, ps) : effect.test.test,
        difficulty: effect.test.difficulty,
        castSl: ctx.sl,
        rules: ctx.rules,
        map: ctx.map,
        rng: ctx.rng,
    });

    lines.push(...r.lines);

    return byCaster ? r.passed : !r.passed;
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

        let removed = 0;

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

            if (!gateEffect(e, target, participants, ctx, lines)) continue;

            const delta = bonusFor(e.delta, e.perSl, ctx.sl);

            next = withPending(target, { corruption: delta });

            lines.push(textRef('battleWfrp.log.pendingCorruption', { target: name, delta }));
        } else if (ailment.success) {
            const e = ailment.data;

            if (e.when === 'wounded' && !ctx.woundedIds?.includes(id)) continue;

            if (!gateEffect(e, target, participants, ctx, lines)) continue;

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

            const total = e.count ? bonusFor(e.count, e.perSl, ctx.sl) : 1;

            let left = e.op === 'cure' ? total - (ctx.itemsSpent ?? 0) : total;

            if (e.op === 'cure' && e.ailment === 'disease')
                left = diseasesLeft(target, left);

            if (left <= 0) continue;

            const entries = Array.from(
                { length: left },
                () => ({
                    kind: e.ailment,
                    op: e.op,
                    ...(e.label && { label: e.label }),
                })
            );

            next = withPending(target, { ailments: entries });
            removed = e.op === 'cure' ? entries.length : 0;

            lines.push(
                textRef('battleWfrp.log.pendingAilment', {
                    target: name,
                    ailment: e.ailment,
                    op: e.op,
                })
            );
        }

        if (next !== target) participants = replaceParticipant(participants, next);

        if (removed > 0 && ailment.success) {
            const paid = applyCasterCost(
                participants,
                ctx.casterId,
                ailment.data.casterCost,
                removed,
                ctx
            );

            participants = paid.participants;
            lines.push(...paid.messages);
        }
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
