import { findParticipant, isActive, isHostile } from '@/lib/utils/battle/kit';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    CastReactionArgs,
    RuleSystemCastReaction,
} from '@/lib/utils/rules/systems/types/magic';
import { PARTICIPANT_STATE } from '@/systems/wfrp/rules/public';
import { canDispel, isCanonDispel, wfrpDispel } from '@/systems/wfrpmagic/rules/dispel/dispel';
import { dispelSpotsOfCast, isDispelRange } from '@/systems/wfrpmagic/rules/dispel/range';
import {
    type LastCast,
    MAGIC_EXT,
    magicState,
    withMagicState,
} from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

const canReact = (
    p: BattleParticipant,
    caster: BattleParticipant,
    { map, round }: CastReactionArgs
): boolean =>
    isActive(p) &&
    isHostile(map, p, caster) &&
    canDispel(p) &&
    magicState(p).dispelRound !== round;

const windowData = (lastCast: LastCast): SystemSlot => {
    const slot = PARTICIPANT_STATE.write({});

    return MAGIC_EXT.write(slot, { lastCast }) ?? slot;
};

export const wfrpCastReaction: RuleSystemCastReaction = {
    mayReact(args) {
        if (!isCanonDispel(args.rules)) return false;

        const caster = findParticipant(args.participants, args.casterId);

        return (
            !!caster && args.participants.some((p) => canReact(p, caster, args))
        );
    },
    open(args) {
        const caster = findParticipant(args.participants, args.casterId);

        const resolved = findParticipant(args.resolved, args.casterId);

        const last = resolved && magicState(resolved).lastCast;

        if (!caster || !last || last.critBonus === 'unstoppableForce')
            return null;

        const spots = dispelSpotsOfCast(last, caster.battleData.position);

        const offers = args.participants
            .filter(
                (p) =>
                    canReact(p, caster, args) &&
                    isDispelRange(p, spots, args.map, args.rules)
            )
            .map((p) => ({
                reactorId: p.basicInfo.id,
                label: 'wfrpMagic.dispel.react' as const,
            }));

        return offers.length > 0
            ? {
                  offers,
                  data: windowData(last),
              }
            : null;
    },
    answer({ reactorId, data, rng, participants, ...args }) {
        const caster = findParticipant(participants, args.casterId);

        const dispeller = findParticipant(participants, reactorId);

        const last = MAGIC_EXT.read(data)?.lastCast;

        if (
            !caster ||
            !dispeller ||
            !last ||
            !canReact(dispeller, caster, { ...args, participants }) ||
            !isDispelRange(
                dispeller,
                dispelSpotsOfCast(last, caster.battleData.position),
                args.map,
                args.rules
            )
        )
            return { participants, lines: [], cancelled: false };

        const result = wfrpDispel({
            dispeller,
            caster,
            spellName: last.spell,
            castSl: last.sl,
            critBonus: last.critBonus,
            rules: args.rules,
            rng,
        });

        const next = withMagicState(dispeller, { dispelRound: args.round });

        return {
            participants: participants.map((p) => (p === dispeller ? next : p)),
            lines: result.lines,
            cancelled: result.dispelled,
        };
    },
};
