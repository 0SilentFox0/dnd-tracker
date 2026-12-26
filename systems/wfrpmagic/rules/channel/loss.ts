import {
    applyAnsweredDamage,
    findParticipant,
    replaceParticipant,
    type Ruleset,
    textRef,
} from '@/lib/utils/battle/kit';
import { rollDie } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    SystemConditionResult,
    TurnHook,
    TurnSubjectCtx,
} from '@/lib/utils/rules/systems/types';
import {
    combatTestEdge,
    DIFFICULTY_SL,
    editionOf,
    participantChars,
    resolvePercentileTest,
    selfSlMod,
    selfTestMod,
    skillTarget,
    value,
} from '@/systems/wfrp/rules/public';
import { CHANNEL_LOSS_DIE } from '@/systems/wfrpmagic/rules/constants';
import { wfrpMiscast } from '@/systems/wfrpmagic/rules/miscast';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

type Ctx = { rules: Ruleset; rng: Rng; round: number };

const testOf = (
    ps: BattleParticipant[],
    p: BattleParticipant,
    skill: 'cool' | 'endurance',
    fallback: 'wp' | 't',
    difficulty: 'hard' | 'average',
    ctx: Ctx
) => {
    const chars = participantChars(p);

    const edition = editionOf(ctx.rules);

    const edge = combatTestEdge(
        ps,
        p,
        { skill, characteristic: fallback, difficulty },
        { rules: ctx.rules }
    );

    return resolvePercentileTest({
        target:
            (skillTarget(chars, skill)?.target ?? value(chars, fallback)) +
            selfTestMod(p, 'test', edition),
        slModifier: DIFFICULTY_SL[difficulty] + selfSlMod(p, edition) + edge.sl,
        mode: edge.mode,
        unitsSl: edge.unitsSl,
        slModel: edition.slModel,
        rng: ctx.rng,
    });
};

const passed = (outcome: string) =>
    outcome === 'success' || outcome === 'critical';

/** Hard Cool test when hit or afflicted while channelling: a failure drains 1d10 SL and a Minor miscast (p236) */
export function channelShock(
    participants: BattleParticipant[],
    id: string,
    ctx: Ctx
): SystemConditionResult {
    const p = findParticipant(participants, id);

    const held = p ? (magicState(p).channelledSl ?? 0) : 0;

    if (!p || held <= 0) return { participants, messages: [] };

    const test = testOf(participants, p, 'cool', 'wp', 'hard', ctx);

    if (passed(test.outcome)) return { participants, messages: [] };

    const lost = Math.min(held, rollDie(CHANNEL_LOSS_DIE, ctx.rng));

    const left = held - lost;

    const cleared = replaceParticipant(
        participants,
        withMagicState(p, {
            channelledSl: undefined,
            miscastSl: lost || undefined,
        })
    );

    const miscast = wfrpMiscast(
        cleared,
        id,
        magicState(p).malignant ? 'major' : 'minor',
        { ...ctx, applyDamage: applyAnsweredDamage }
    );

    const after = findParticipant(miscast.participants, id);

    return {
        participants:
            after && left > 0
                ? replaceParticipant(
                      miscast.participants,
                      withMagicState(after, { channelledSl: left })
                  )
                : miscast.participants,
        messages: [
            textRef('wfrpMagic.log.channelLost', {
                name: p.basicInfo.name,
                lost,
                left,
            }),
            ...miscast.messages,
        ],
    };
}

/** An unattended pool needs an Average Endurance test each turn or it fades (p236) */
export function channelUpkeep(
    participants: BattleParticipant[],
    id: string,
    ctx: Ctx
): SystemConditionResult {
    const p = findParticipant(participants, id);

    const held = p ? (magicState(p).channelledSl ?? 0) : 0;

    if (!p || held <= 0 || magicState(p).channelledNow)
        return { participants, messages: [] };

    const test = testOf(participants, p, 'endurance', 't', 'average', ctx);

    const name = p.basicInfo.name;

    if (passed(test.outcome))
        return {
            participants,
            messages: [
                textRef('wfrpMagic.log.channelKept', { name, left: held }),
            ],
        };

    return {
        participants: replaceParticipant(
            participants,
            withMagicState(p, { channelledSl: undefined })
        ),
        messages: [
            textRef('wfrpMagic.log.channelLost', {
                name,
                lost: held,
                left: 0,
            }),
        ],
    };
}

export const wfrpChannelUpkeep: TurnHook<TurnSubjectCtx> = (ctx) =>
    editionOf(ctx.rules).magicModel === 'canon5e'
        ? channelUpkeep(ctx.participants, ctx.id, ctx)
        : { participants: ctx.participants, messages: [] };
