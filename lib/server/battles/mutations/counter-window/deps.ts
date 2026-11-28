import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SpellRequestData } from '@/lib/schemas/battles';
import type { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import type { CounterOffer } from '@/lib/utils/battle/counter/types';
import { BattleOperationError } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { resolveChosenSlot } from '@/lib/utils/battle/spell/slot';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';
import { slotLevel, slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
import type { BattleParticipant } from '@/types/battle';

export type SpellOptions = Parameters<typeof createSpellMutation>[1];

export type SpellRunner = ReturnType<typeof createSpellMutation>;

export interface CounterWindowDeps {
    spell?: (options: SpellOptions) => SpellRunner;
    now?: () => number;
}

export interface ResolvedDeps {
    spellRunner: (options: SpellOptions) => SpellRunner;
    now: () => number;
}

export const stale = () =>
    new BattleOperationError(409, API_ERRORS.COUNTER_WINDOW_STALE);

export const forbidden = () => new BattleAccessError(403, API_ERRORS.FORBIDDEN);

// Spell-slot lookup stays here until the magic seam exposes one (lane Q7).
function slotKeyFor(reactor: BattleParticipant, level: number) {
    const slots = reactor.spellcasting.spellSlots ?? {};

    return slotRestoreOrder(slots).find(
        (key) =>
            slotLevel(slots, key) === level &&
            resolveChosenSlot(reactor, level, key).ok
    );
}

export function counterRequest(args: {
    offer: CounterOffer;
    reactor: BattleParticipant;
    actorId: string;
    slotLevelChoice: number | undefined;
}): SpellRequestData {
    const { offer, reactor, actorId, slotLevelChoice } = args;

    if (offer.spellId === undefined) throw stale();

    const base = {
        casterId: offer.reactorId,
        spellId: offer.spellId,
        targetIds: [actorId],
        diceRolls: [],
    };

    if (offer.slotLevels.length === 0)
        return { ...base, ...(offer.grantKey && { grantKey: offer.grantKey }) };

    const level = slotLevelChoice ?? offer.slotLevels[0];

    const slotKey = offer.slotLevels.includes(level)
        ? slotKeyFor(reactor, level)
        : undefined;

    if (!slotKey)
        throw new BattleRuleError('action_rejected', API_ERRORS.SLOT_MISSING);

    return { ...base, slotKey };
}
