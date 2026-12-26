import type { Spell } from '@prisma/client';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import type { AttackBody } from '@/lib/server/battles/mutations/attack/attack-input';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { createCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-mutation';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { reactionPendingOf } from '@/lib/utils/battle/reaction/pending';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

export const D20 = { ...DEFAULT_RULES, system: { key: 'd20' } } as Ruleset;

const base = createMockParticipant();

export const row = (over: Record<string, unknown>) =>
    ({
        campaignId: 'c1',
        groupId: null,
        icon: null,
        dice: 0,
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

export const SPELLS: Record<string, Spell> = {
    shield: row({
        id: 'shield',
        name: 'Shield',
        level: 1,
        cost: 'reaction',
        casting: { reactionOn: { on: 'hitAgainst' } },
        spellEffects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 5,
                duration: { rounds: 1 },
            },
        ],
    }),
    rebuke: row({
        id: 'rebuke',
        name: 'Hellish Rebuke',
        level: 1,
        dice: 2,
        cost: 'reaction',
        casting: { reactionOn: { on: 'damageTaken' } },
        targeting: { kind: 'enemy', range: 60 },
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
    }),
    counterspell: row({
        id: 'counterspell',
        name: 'Counterspell',
        level: 3,
        cost: 'reaction',
        spellEffects: [{ kind: 'interruptCast' }],
    }),
    firebolt: row({
        id: 'firebolt',
        name: 'Fire Bolt',
        level: 0,
        dice: 1,
        cost: 'action',
        targeting: { kind: 'enemy', range: 120 },
        resolution: { kind: 'attack' },
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
    }),
};

export const deps = {
    loadSpell: async (id: string) => SPELLS[id] ?? null,
    loadSpells: async (
        _campaignId: string,
        ids: string[],
        answers: string[] = []
    ) => [...ids, ...answers].flatMap((id) => (SPELLS[id] ? [SPELLS[id]] : [])),
    loadPool: async () => ({ units: [], races: [] }),
};

export const attackNamed = (
    id: string,
    type: AttackType = AttackType.MELEE
) => ({
    id,
    name: id,
    type,
    attackBonus: 1,
    damageDice: '1d8',
    damageType: 'slashing',
});

export function actor(
    id: string,
    side: ParticipantSide,
    over: Partial<BattleParticipant> = {}
): BattleParticipant {
    return createMockParticipant({
        basicInfo: {
            ...base.basicInfo,
            id,
            name: id,
            side,
            controlledBy: side === ParticipantSide.ENEMY ? 'dm' : 'user-1',
        },
        combatStats: { ...base.combatStats, armorClass: 15 },
        ...over,
    });
}

export const foe = (over: Partial<BattleParticipant> = {}) =>
    actor('foe', ParticipantSide.ENEMY, {
        combatStats: { ...base.combatStats, armorClass: 15, maxTargets: 2 },
        battleData: {
            ...base.battleData,
            attacks: [
                attackNamed('claw'),
                attackNamed('bow', AttackType.RANGED),
            ],
        },
        spellcasting: {
            spellSlots: {},
            knownSpells: ['firebolt'],
            spellAttackBonus: 5,
        },
        ...over,
    });

export const wizardOf = (
    id = 'wiz',
    known: string[] = ['shield'],
    over: Partial<BattleParticipant> = {}
) =>
    actor(id, ParticipantSide.ALLY, {
        spellcasting: {
            spellSlots: { '1': { max: 2, current: 2 } },
            knownSpells: known,
        },
        ...over,
    });

export const withAbility = (
    p: BattleParticipant,
    ability: ReturnType<typeof resolved>
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [...p.battleData.resolvedAbilities, ability],
    },
});

export const ctxOf = (
    participants: BattleParticipant[],
    over: Partial<BattleMutationContext> = {}
): BattleMutationContext =>
    ({
        scene: {
            id: 'b1',
            campaignId: 'c1',
            status: 'active',
            round: 1,
            turnIndex: 0,
            version: 2,
            eventSeq: 3,
            pendingChoice: null,
            startedAt: null,
            completedAt: null,
        },
        meta: {
            name: 'b',
            description: null,
            setup: [],
            friendlyFire: false,
            rules: D20,
            critChoiceByDm: false,
            map: null,
            createdAt: new Date(),
        },
        participants,
        pending: [],
        userId: 'dm-user',
        isDM: true,
        ...over,
    }) as BattleMutationContext;

export const asPlayer = (
    ctx: BattleMutationContext,
    userId = 'user-1'
): BattleMutationContext => ({ ...ctx, userId, isDM: false });

export const attackBody = (over: Record<string, unknown> = {}): AttackBody =>
    attackBodySchema.parse({
        attackerId: 'foe',
        targetId: 'wiz',
        attackId: 'claw',
        d20Roll: 12,
        damageRolls: [4],
        ...over,
    });

export const attack = createAttackMutation(deps as never);

export const cast = createSpellMutation(deps as never);

export const windowOf = (out: MutationResult) =>
    reactionPendingOf(out.scene?.pendingChoice);

export const advance = (
    ctx: BattleMutationContext,
    out: MutationResult
): BattleMutationContext => ({
    ...ctx,
    participants: out.participants,
    scene: {
        ...ctx.scene,
        pendingChoice: out.scene?.pendingChoice ?? null,
    } as BattleMutationContext['scene'],
});

export const machine = (now?: () => number) =>
    createCounterWindowMutation({
        attack: (c, b, r, replay) =>
            createAttackMutation(deps as never, replay)(c, b, r),
        spell: (o) => createSpellMutation(deps as never, o),
        now,
    });

export const find = (out: MutationResult, id: string) =>
    out.participants.find((p) => p.basicInfo.id === id) as BattleParticipant;

export const reactBy = (
    windowId: string,
    reactorId: string,
    optionId: string,
    slotLevel?: number
) =>
    ({
        action: 'reaction',
        windowId,
        reactorId,
        optionId,
        ...(slotLevel !== undefined && { slotLevel }),
    }) as const;

export const passBy = (windowId: string, reactorId: string) =>
    ({ action: 'pass', windowId, reactorId }) as const;

export async function openShieldWindow(
    participants = [foe(), wizardOf()],
    body: Record<string, unknown> = {},
    over: Partial<BattleMutationContext> = {}
) {
    const ctx = ctxOf(participants, over);

    const out = await attack(ctx, attackBody(body));

    const pending = windowOf(out);

    if (!pending) throw new Error('reaction window did not open');

    return { ctx: advance(ctx, out), pending, out };
}
