import { damageKey, spellResistances } from './resist';

import type { AbilityKey } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { calculateAttackBonus } from '@/lib/utils/battle/attack/bonus';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { averageAttackDamage } from '@/lib/utils/battle/damage/average';
import { scaleDamage } from '@/lib/utils/battle/damage/scale';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import { savesOf } from '@/lib/utils/battle/saves/access';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type {
    CharacterDprBreakdown,
    UnitSpellPower,
} from '@/types/battle/setup';

export type { UnitSpellPower };

export interface UnitStats {
    unitId: string;
    name: string;
    dpr: number;
    hp: number;
    kpi: number;
    level: number;
    raceId: string | null;
    ac?: number;
    attackBonus?: number;
    /** Best weapon's `kind:damageType` (party profile when the unit is an ally). */
    damageKey?: string;
    resist?: Record<string, number>;
    spell?: UnitSpellPower;
    summon?: boolean;
    /** Strikes of one attack action, already in `dpr`; absent for one */
    strikes?: number;
    cr?: number;
    xp?: number;
}

/** Average damage per turn a module adds to a hero, before the hero's own multipliers */
export interface ExtraDpr {
    weapon: number;
    spell: number;
}

export interface GetCharacterStatsParams {
    participant: BattleParticipant;
    rules: Ruleset;
    extraDpr?: ExtraDpr;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

function bestAttack(
    p: BattleParticipant,
    type: AttackType,
    rules: Ruleset
): { avg: number; attack: BattleAttack } {
    const own = p.battleData.attacks.filter(
        (a) => attackKindOf(a.type) === type
    );

    const options: BattleAttack[] =
        own.length > 0
            ? own
            : [
                  {
                      name: '',
                      type,
                      attackBonus: 0,
                      damageDice: '',
                      damageType: 'physical',
                  } as BattleAttack,
              ];

    return options
        .map((attack) => ({
            avg: averageAttackDamage(p, attack, rules, [p]).total,
            attack,
        }))
        .reduce((best, o) => (o.avg > best.avg ? o : best));
}

export function getCharacterStats({
    participant,
    rules,
    extraDpr,
}: GetCharacterStatsParams): {
    dpr: number;
    hp: number;
    level: number;
    kpi: number;
    spellDpr: number;
    toHit: number;
    ac: number;
    weaponDpr: number;
    damageKey: string;
    saves: Record<AbilityKey, number>;
    spellResist: Record<string, number>;
    dprBreakdown: CharacterDprBreakdown;
} {
    const melee = bestAttack(participant, AttackType.MELEE, rules);

    const ranged = bestAttack(participant, AttackType.RANGED, rules);

    const meleeAvg = melee.avg;

    const rangedAvg = ranged.avg;

    const physicalDpr = Math.max(meleeAvg, rangedAvg);

    const best = (rangedAvg > meleeAvg ? ranged : melee).attack;

    const toHit = calculateAttackBonus(participant, best, rules, [participant]);

    const racialMagicPercent = collectModifiers(
        [participant],
        participant.basicInfo.id,
        { damage: { kind: 'magic' } }
    ).percent;

    const spellDpr =
        (extraDpr?.spell ?? 0) *
        scaleDamage(rules, participant, 1, 'magic').multiplier *
        (1 + racialMagicPercent / 100);

    const bestKindMultiplier = scaleDamage(
        rules,
        participant,
        1,
        attackKindOf(best.type)
    ).multiplier;

    const nonMagicDpr = (extraDpr?.weapon ?? 0) * bestKindMultiplier;

    const dpr = physicalDpr + spellDpr + nonMagicDpr;

    const weaponDpr = physicalDpr + nonMagicDpr;

    const hp = participant.combatStats.maxHp;

    return {
        dpr,
        hp,
        level: participant.abilities.level,
        kpi: hp > 0 ? dpr / hp : 0,
        spellDpr,
        toHit,
        ac: getEffectiveArmorClass(participant),
        weaponDpr,
        damageKey: damageKey(attackKindOf(best.type), best.damageType),
        saves: savesOf(rules).modifiers(participant),
        spellResist: spellResistances(participant, rules),
        dprBreakdown: {
            physicalDpr,
            meleeAvg,
            rangedAvg,
            spellDpr,
            nonMagicDpr,
            logLines: [
                textRef('battleSetup.dprBreakdown.physical', {
                    melee: String(round1(meleeAvg)),
                    ranged: String(round1(rangedAvg)),
                    physical: String(round1(physicalDpr)),
                }),
                textRef('battleSetup.dprBreakdown.spell', {
                    value: String(round1(spellDpr)),
                }),
                textRef('battleSetup.dprBreakdown.nonMagic', {
                    value: String(round1(nonMagicDpr)),
                }),
                textRef('battleSetup.dprBreakdown.total', {
                    physical: String(round1(physicalDpr)),
                    spell: String(round1(spellDpr)),
                    nonMagic: String(round1(nonMagicDpr)),
                    total: String(round1(dpr)),
                }),
            ],
        },
    };
}
