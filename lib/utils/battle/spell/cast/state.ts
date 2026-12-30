import type { AttackType } from '@/lib/constants/battle';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import type { Suppression } from '@/lib/utils/abilities/engine/effects/suppression';
import type { Effect, StaticEffect } from '@/lib/utils/abilities/schema';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import type { Degree } from '@/lib/utils/battle/common/degree';
import { newBattleAction } from '@/lib/utils/battle/common/new-action';
import { logFields } from '@/lib/utils/battle/log/lines';
import type { OpenSpellHit } from '@/lib/utils/battle/spell/cast/hit/spell-hit';
import type { SpellPower } from '@/lib/utils/battle/spell/numbers/power';
import type { TransformRequest } from '@/lib/utils/battle/transform/types';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    CastTargeting,
    SpellDefinition,
} from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BattleAction, DamageStep } from '@/types/battle/actions';
import type { GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type ChosenSpell = Omit<CastableSpell, 'definition'> & {
    definition: Omit<SpellDefinition, 'effects' | 'targeting'> & {
        effects: Effect[];
        targeting: CastTargeting;
    };
};

export interface Outcome {
    skip: boolean;
    factor: number;
    raceMultiplier: number;
    critExtra?: number;
    /** The `additional_damage` die, already counted in `critExtra` */
    critDie?: number;
    /** Dice of a part with its own roll show their maximum instead of doubling */
    maxDice?: boolean;
    negateEffects?: boolean;
    halfMiss?: boolean;
    /** Passed the spell's tested resolution and takes only the reduced damage: no rider effects */
    resisted?: true;
    attack?: { kind: AttackType; crit: boolean };
    save?: { success: boolean; margin: number; degree?: Degree };
}

export interface SuppressionRoll {
    fired: 'weaker' | 'slot';
    suppression: Suppression;
}

export interface SpellCastState {
    flow: ActionFlow;
    spell: ChosenSpell;
    caster: BattleParticipant;
    targetIds: string[];
    touchedIds: Set<string>;
    info: {
        spellId: string;
        school: string | null;
        level: number;
        castLevel?: number;
        slotLevel?: number;
        slotKey?: string;
    };
    /** HP the caster paid for the cast: a price, left out of damage and healing */
    healthSpent?: number;
    castLevel: number;
    chosenCastLevel?: number;
    ability: ResolvedAbility;
    grant?: SpellGrant;
    power: SpellPower;
    /** The coin of an orc suppression aura over this cast; absent when the caster is not suppressed */
    suppressionRoll?: SuppressionRoll;
    saveDc: number | undefined;
    attackBonus?: number;
    extensionDamage: number;
    castDetails?: SystemSlot;
    /** Margin of the casting test, read by system-tested resolutions */
    castMargin?: number;
    /** Cells of the targets that remain when the roll could not pay for all declared ones */
    finalTargets?: readonly GridPoint[];
    battleId: string;
    actionModifiers: Record<string, StaticEffect[]>;
    rng: () => number;
    saveRolls: Array<{ participantId: string; roll: number }>;
    attackRolls: Array<{ participantId: string; roll: number }>;
    diceRolls: number[];
    diceCount: number;
    diceSides: number;
    attacks: NonNullable<BattleAction['actionDetails']['spellAttacks']>;
    saves: NonNullable<BattleAction['actionDetails']['savingThrows']>;
    damageSteps: Record<string, DamageStep[]>;
    outcomes: Map<string, Outcome>;
    summons: SummonRequest[];
    transforms: TransformRequest[];
    dealt: number;
    dealtTo?: Record<string, number>;
    /** By victim; only while the parts of one hit are being applied */
    openHits?: Map<string, OpenSpellHit>;
}

export function abilityOf(spell: ChosenSpell): ResolvedAbility {
    return {
        id: `spell-${spell.id}`,
        name: spell.name,
        trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
        effects: spell.definition.effects,
        stackable: spell.definition.stackable === true,
        maxStacks: spell.definition.maxStacks,
        key: `spell:${spell.id}`,
        source: {
            type: 'skill',
            id: spell.id,
            name: spell.name,
            icon: spell.icon,
        },
    } as ResolvedAbility;
}

export function actionOf(
    caster: BattleParticipant,
    spell: CastableSpell,
    targets: BattleParticipant[],
    battleId: string,
    round: number,
    text: LogLine | LogLine[]
): BattleAction {
    return newBattleAction(
        caster,
        'spell',
        { battleId, round, targets },
        {
            actionDetails: {
                spellId: spell.id,
                spellName: spell.name,
                spellLevel: spell.level,
                ...(spell.fx && { spellFx: spell.fx }),
            },
            ...logFields(text),
        }
    );
}

export const spellDiceOf = (
    state: Pick<SpellCastState, 'diceCount' | 'diceSides'>
): string | undefined =>
    state.diceCount > 0 && state.diceSides > 0
        ? `${state.diceCount}d${state.diceSides}`
        : undefined;
