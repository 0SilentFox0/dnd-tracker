import { applyWfrpConditionTo } from '../conditions/apply';
import { editionOf } from '../edition';
import { wfrpState, withWfrpState } from '../state';
import { rollSlot, rowText } from '../tables/resolve';
import { hasTalent, talentCount } from '../traits/talents';
import { CHANNEL_MISCAST_STEP, SIN_WRATH_STEP } from './constants';

import { findParticipant, replaceParticipant, type Ruleset, textRef } from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    ApplyDamageConsequences,
    SystemConditionResult,
} from '@/lib/utils/rules/systems/types';
import { loseWounds } from '@/systems/wfrp/rules/combat/direct-damage';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function applyMiscastWounds(
    start: BattleParticipant[],
    casterId: string,
    wounds: number,
    canonModel: boolean,
    ctx: Parameters<typeof wfrpMiscast>[3]
): SystemConditionResult {
    let participants = start;

    const messages: LogLine[] = [];

    const found = findParticipant(participants, casterId);

    const pool = canonModel ? found && wfrpState(found).channelledSl : 0;

    // The pool is parked during the wound so it cannot trigger a second Cool test
    const before =
        pool && found
            ? withWfrpState(found, { channelledSl: undefined })
            : found;

    if (wounds > 0 && before) {
        const r = loseWounds(participants, before, wounds, {
            rules: ctx.rules,
            rng: ctx.rng,
            round: ctx.round,
            applyDamage: ctx.applyDamage,
        });

        participants = r.participants;

        messages.push(...r.messages);

        const hurt = pool ? findParticipant(participants, casterId) : undefined;

        if (hurt)
            participants = replaceParticipant(
                participants,
                withWfrpState(hurt, { channelledSl: pool })
            );
    }

    return { participants, messages };
}

const SLOT_OF: Record<string, 'wrath' | 'miscastMajor' | 'miscastMinor'> = {
    wrath: 'wrath',
    major: 'miscastMajor',
};

const INSTINCTIVE_DICTION_STEP = 20;

/** Aethyric Attunement rolls the minor table twice (the major one from rank 2) and keeps the better result */
function bestMiscastRoll(
    caster: BattleParticipant,
    kind: string,
    offset: number,
    ctx: { rng: Rng; rules: Ruleset; presetRoll?: number }
) {
    const slot = SLOT_OF[kind] ?? 'miscastMinor';

    const rank = talentCount(caster, 'aethyricAttunement');

    const twice =
        (kind === 'minor' && rank >= 1) || (kind === 'major' && rank >= 2);

    const first = rollSlot(ctx.rules, slot, ctx.rng, ctx.presetRoll, offset);

    if (!twice) return first;

    const second = rollSlot(ctx.rules, slot, ctx.rng, undefined, offset);

    return second.roll < first.roll ? second : first;
}

export function wfrpMiscast(
    ps: BattleParticipant[],
    casterId: string,
    kind: string,
    ctx: {
        round: number;
        rng: Rng;
        rules: Ruleset;
        applyDamage: ApplyDamageConsequences;
        presetRoll?: number;
    }
): SystemConditionResult {
    const caster = findParticipant(ps, casterId);

    if (!caster) return { participants: ps, messages: [] };

    const canonModel = editionOf(ctx.rules).magicModel === 'canon5e';

    const canonWrath = kind === 'wrath' && canonModel;

    const sin = canonWrath ? (wfrpState(caster).sin ?? 0) : 0;

    const lostSl = canonModel ? (wfrpState(caster).miscastSl ?? 0) : 0;

    const offset =
        sin * SIN_WRATH_STEP +
        lostSl * CHANNEL_MISCAST_STEP -
        (kind === 'minor' && hasTalent(caster, 'instinctiveDiction')
            ? INSTINCTIVE_DICTION_STEP
            : 0);

    const { row, roll } = bestMiscastRoll(caster, kind, offset, ctx);

    if (roll + offset < 1) {
        const calm = lostSl
            ? replaceParticipant(
                  ps,
                  withWfrpState(caster, { miscastSl: undefined })
              )
            : ps;

        return {
            participants: calm,
            messages: [
                textRef('wfrpMagic.log.miscastAvoided', {
                    name: caster.basicInfo.name,
                }),
            ],
        };
    }

    const effect = rowText(row);

    const name = caster.basicInfo.name;

    const messages: LogLine[] = [
        textRef(
            kind === 'wrath' ? 'wfrpMagic.log.wrath' : 'wfrpMagic.log.miscast',
            { name, effect }
        ),
    ];

    let participants = lostSl
        ? replaceParticipant(
              ps,
              withWfrpState(caster, { miscastSl: undefined })
          )
        : ps;

    for (const e of row.effects) {
        if (e.type !== 'condition') continue;

        const target = findParticipant(participants, casterId) ?? caster;

        const applied = applyWfrpConditionTo(target, {
            rng: ctx.rng,
            key: e.key,
            levels: e.levels,
            round: ctx.round,
            edition: editionOf(ctx.rules),
            sourceName: effect,
            concealed: true,
        });

        participants = replaceParticipant(participants, applied.participant);

        messages.push(...applied.messages);
    }

    const wounds = row.effects.reduce(
        (sum, e) => (e.type === 'wounds' ? sum + e.amount : sum),
        0
    );

    const woundOut = applyMiscastWounds(
        participants,
        casterId,
        wounds,
        canonModel,
        ctx
    );

    participants = woundOut.participants;

    messages.push(...woundOut.messages);

    if (canonWrath && sin > 0) {
        const current = findParticipant(participants, casterId);

        if (current)
            participants = replaceParticipant(
                participants,
                withWfrpState(current, {
                    sin: sin > 1 ? sin - 1 : undefined,
                })
            );
    }

    return { participants, messages };
}
