import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import type { ReactionTriggerInfo } from '@/lib/utils/battle/reaction/types';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export const D20 = { ...DEFAULT_RULES, system: { key: 'd20' } } as Ruleset;

export const hit = (
    over: Partial<ReactionTriggerInfo> = {}
): ReactionTriggerInfo => ({
    on: 'hitAgainst',
    attackerId: 'foe',
    targetId: 'wiz',
    attackKind: 'melee' as never,
    ...over,
});

export const reactionAbility = (
    id: string,
    trigger: object,
    effects: object[]
): ResolvedAbility =>
    resolved({
        id,
        name: id,
        trigger: { event: 'reaction', ...trigger },
        effects,
    } as never);

export const parry = reactionAbility('parry', { on: 'hitAgainst' }, [
    { kind: 'modifyStat', stat: 'armor', flat: 2 },
]);

export const mk = (
    id: string,
    side: ParticipantSide,
    over: Partial<BattleParticipant> = {},
    abilities: ResolvedAbility[] = []
): BattleParticipant => ({
    ...makeParticipant({ id, side, abilities }),
    ...over,
});

export const shieldSpell: CastableSpell = {
    id: 'shield',
    name: 'Shield',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'reaction',
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        effects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 5,
                duration: { rounds: 1 },
            },
        ],
        raceModifiers: [],
        casting: { reactionOn: { on: 'hitAgainst' } },
    },
} as unknown as CastableSpell;

export const wizard = (id = 'wiz'): BattleParticipant =>
    mk(id, ParticipantSide.ALLY, {
        spellcasting: {
            spellSlots: { '1': { max: 2, current: 2 } },
            knownSpells: ['shield'],
        },
    });

export const flowOf = (
    ps: BattleParticipant[],
    crit?: ActionFlow['ctx']['crit']
): ActionFlow => ({
    ps,
    messages: [],
    summons: [],
    ctx: { round: 1, rng: seq(0.5), rules: D20, crit },
});
