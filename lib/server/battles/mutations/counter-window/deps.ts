import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import type { AttackBody } from '@/lib/server/battles/mutations/attack/attack-input';
import type { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import type { CounterOffer } from '@/lib/utils/battle/counter/types';
import type { CritResume } from '@/lib/utils/battle/crit-choice/types';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleOperationError } from '@/lib/utils/battle/pipeline/run-battle-mutation/types';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';

export type SpellOptions = Parameters<typeof createSpellMutation>[1];

export type SpellRunner = ReturnType<typeof createSpellMutation>;

export type AttackRunner = (
    ctx: BattleMutationContext,
    body: AttackBody,
    resume: CritResume,
    replay: { serverRolls?: boolean }
) => Promise<MutationResult>;

export interface CounterWindowDeps {
    spell: (options: SpellOptions) => SpellRunner;
    attack: AttackRunner;
    now?: () => number;
}

export interface ResolvedDeps {
    spellRunner: (options: SpellOptions) => SpellRunner;
    attackRunner: AttackRunner;
    now: () => number;
}

export const stale = () =>
    new BattleOperationError(409, API_ERRORS.COUNTER_WINDOW_STALE);

export const forbidden = () => new BattleAccessError(403, API_ERRORS.FORBIDDEN);

export function counterRequest(args: {
    offer: CounterOffer;
    reactor: BattleParticipant;
    actorId: string;
    slotLevelChoice: number | undefined;
    rules: Ruleset;
}): SpellRequestData {
    const { offer, reactor, actorId, slotLevelChoice, rules } = args;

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
        ? castResourceOf(rules, reactor, {
              id: offer.spellId,
              level,
          })?.slotKeyFor(reactor, level)
        : undefined;

    if (!slotKey)
        throw new BattleRuleError('action_rejected', API_ERRORS.SLOT_MISSING);

    return { ...base, slotKey };
}
