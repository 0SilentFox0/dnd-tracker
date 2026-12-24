import { AttackType, ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    DamageScaleKind,
    RuleSystemCombat,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const MULTIPLIER_FIELDS = {
    [AttackType.MELEE]: 'meleeMultiplier',
    [AttackType.RANGED]: 'rangedMultiplier',
    magic: 'magicMultiplier',
} as const satisfies Record<
    DamageScaleKind,
    keyof BattleParticipant['abilities']
>;

function multiplierOf(p: BattleParticipant, kind: DamageScaleKind): number {
    const raw = p.abilities[MULTIPLIER_FIELDS[kind]] ?? 1;

    return Number.isFinite(raw) ? clamp(raw, 0.1, 3) : 1;
}

const ARCHETYPE_REFS: Record<string, LogLine> = {
    universal: textRef('heroScalingLog.archetypeOf.universal'),
    warrior: textRef('heroScalingLog.archetypeOf.warrior'),
    paladin: textRef('heroScalingLog.archetypeOf.paladin'),
    ranger: textRef('heroScalingLog.archetypeOf.ranger'),
    rogue: textRef('heroScalingLog.archetypeOf.rogue'),
    mage: textRef('heroScalingLog.archetypeOf.mage'),
};

function archetypeRef({ abilities }: BattleParticipant): LogLine {
    const { archetypeKey: key, archetypeName: name } = abilities;

    if (key && Object.hasOwn(ARCHETYPE_REFS, key)) return ARCHETYPE_REFS[key];

    return name
        ? textRef('heroScalingLog.archetypeNamed', { name })
        : textRef('heroScalingLog.archetype');
}

export const heroDamageScale: NonNullable<RuleSystemCombat['damageScale']> = (
    p,
    damage,
    kind
) => {
    if (p.basicInfo.sourceType !== ParticipantSourceType.CHARACTER) return null;

    const multiplier = multiplierOf(p, kind);

    return multiplier === 1
        ? null
        : {
              damage: Math.floor(damage * multiplier),
              multiplier,
              label: archetypeRef(p),
              step: textRef('heroScalingLog.archetype'),
          };
};
