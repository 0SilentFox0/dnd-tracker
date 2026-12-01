import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type {
    ResolveAttackCtx,
    ResolvedAttack,
} from '@/lib/utils/rules/systems/types';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import type { PercentileAttackDetails } from '@/systems/wfrp/rules/percentile/details';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ACTION_SLOT, ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

export const canonRules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

export const legacyRules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'legacy' },
});

export const unit = (
    id: string,
    side: ParticipantSide = ParticipantSide.ALLY,
    x = 0
): BattleParticipant => {
    const p = makeParticipant({ id, hp: 20, maxHp: 20, side });

    return {
        ...p,
        battleData: { ...p.battleData, position: { x, y: 0 } },
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, ws: 45, bs: 45 },
            }),
        },
    };
};

export const attackWith = (
    type: AttackType = AttackType.MELEE,
    slot: Parameters<typeof ATTACK_SLOT.write>[0] = {
        qualities: [],
        flaws: [],
    }
): BattleAttack =>
    ({
        id: 'w',
        name: 'w',
        type,
        attackBonus: 0,
        damageDice: '',
        damageType: 'physical',
        system: ATTACK_SLOT.write(slot),
    }) as unknown as BattleAttack;

export const ctxOf = (
    over: Partial<ResolveAttackCtx> = {}
): ResolveAttackCtx => {
    const attacker = over.attacker ?? unit('a');

    const target = over.target ?? unit('t', ParticipantSide.ENEMY, 1);

    return {
        attacker,
        target,
        attack: attackWith(),
        participants: [attacker, target],
        rules: canonRules,
        rng: () => 0.5,
        ...over,
    };
};

export const baseResult = (
    over: Partial<ResolvedAttack> = {},
    details: Partial<PercentileAttackDetails> = {}
): ResolvedAttack => ({
    isHit: true,
    lines: [],
    attackRoll: {
        isHit: true,
        isCritical: false,
        isCriticalFail: false,
        totalAttackValue: 30,
        attackBonus: 0,
        advantageUsed: false,
        chosenD20: 30,
        system: ACTION_SLOT.write({
            attack: {
                roll: 30,
                target: 45,
                sl: 1,
                netSl: 1,
                location: 'body',
                doubles: false,
                ...details,
            } as PercentileAttackDetails,
        }),
    },
    ...over,
});
