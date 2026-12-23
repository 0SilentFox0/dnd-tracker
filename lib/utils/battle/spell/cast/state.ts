import type { AttackType } from '@/lib/constants/battle';
import type { SummonRequest } from '@/lib/utils/abilities/engine/core/types';
import type { Suppression } from '@/lib/utils/abilities/engine/effects/suppression';
import {
    type Amount,
    type Effect,
    type StaticEffect,
} from '@/lib/utils/abilities/schema';
import { nestedEffects } from '@/lib/utils/abilities/schema/nested-effects';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { newBattleAction } from '@/lib/utils/battle/common/new-action';
import { logFields } from '@/lib/utils/battle/log/lines';
import type { OpenSpellHit } from '@/lib/utils/battle/spell/cast/spell-hit';
import type { SpellPower } from '@/lib/utils/battle/spell/power';
import type { TransformRequest } from '@/lib/utils/battle/transform/types';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    AnchoredZoneEffect,
    BurstEffect,
    CastTargeting,
    ChooseOneOption,
    GrantAbilityEffect,
    GrantCastEffect,
    GrantSpellEffect,
    HitRiderEffect,
    SpellDefinition,
    SpellEffect,
} from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BattleAction, DamageStep } from '@/types/battle-actions';
import type { GridPoint } from '@/types/battle-grid';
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
    negateEffects?: boolean;
    halfMiss?: boolean;
    /** Passed the spell's tested resolution and takes only the reduced damage: no rider effects */
    resisted?: true;
    attack?: { kind: AttackType; crit: boolean };
    save?: { success: boolean; margin: number };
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

function amountOf(e: Effect): Amount | undefined {
    switch (e.kind) {
        case 'dealDamage':
        case 'heal':
        case 'tempHp':
            return e.amount;
        case 'dot':
            return e.damagePerRound;
        case 'hot':
            return e.healPerRound;
        default:
            return undefined;
    }
}

export const usesRoll = (e: Effect) => {
    const a = amountOf(e);

    return (
        (typeof a === 'object' && a !== null && 'spellRoll' in a) ||
        (e.kind === 'dealDamage' && !!e.byDistance)
    );
};

export const isDamageEffect = (e: Effect) =>
    e.kind === 'dealDamage' || e.kind === 'dot';

/** Can add a part to the hit; a plain `randomOf` settles its own damage in the ability engine */
export const canDealDamage = (e: Effect): boolean =>
    e.kind === 'dealDamage' ||
    ((e.kind === 'when' || (e.kind === 'randomOf' && !!e.perTarget)) &&
        !!nestedEffects(e)?.some(canDealDamage));

export const NO_TARGET_KINDS = new Set<Effect['kind']>(['note', 'summon']);

export const targetOf = (e: Effect) =>
    NO_TARGET_KINDS.has(e.kind) ? undefined : (e as { target?: string }).target;

export const isPerTarget = (e: Effect) =>
    !NO_TARGET_KINDS.has(e.kind) &&
    (targetOf(e) === undefined || targetOf(e) === 'eventTarget');

export const isPoolHeal = (e: Effect) => e.kind === 'heal' && e.pool === true;

export const readsEventDamage = (e: Effect) =>
    (e.kind === 'heal' ||
        e.kind === 'dealDamage' ||
        (e.kind === 'maxHpBoost' && e.fromDamageDealt === true)) &&
    typeof e.amount === 'object' &&
    'percentOf' in e.amount &&
    e.amount.percentOf === 'eventDamage';

/** Damage with its own dice, number or formula: a made save or a half miss scales it apart from the spell roll */
export const hasOwnDamage = (e: Effect) =>
    e.kind === 'dealDamage' && !usesRoll(e) && !readsEventDamage(e);

type ChooseOneSpellOnlyKind = Extract<
    ChooseOneOption,
    {
        kind:
            | 'grantAbility'
            | 'grantCast'
            | 'summonInline'
            | 'transform'
            | 'naturalWeapon'
            | 'weaponOverride'
            | 'suppressConditions'
            | 'setWeather'
            | 'disperseZones';
    }
>['kind'];

export const SPELL_ONLY_KINDS = new Set<string>([
    'inputDice',
    'grantCast',
    'hitRider',
    'grantAbility',
    'moveSelf',
    'teleportSelf',
    'createTerrain',
    'anchoredZone',
    'burst',
    'moveSummon',
    'summonInline',
    'transform',
    'naturalWeapon',
    'weaponOverride',
    'grantSpell',
    'phantom',
    'interruptCast',
    'suppressConditions',
    'sheetEffect',
    'askDm',
    'revealFog',
    'remoteSensor',
    'showTokens',
    'setWeather',
    'disperseZones',
    'worldTravel',
]);

const isPlainOption = (
    o: ChooseOneOption
): o is Exclude<ChooseOneOption, { kind: ChooseOneSpellOnlyKind }> =>
    !SPELL_ONLY_KINDS.has(o.kind);

export const flatEffects = (effects: Array<Effect | SpellEffect>): Effect[] =>
    effects.flatMap((e) =>
        e.kind === 'randomOf' || e.kind === 'when'
            ? (nestedEffects(e) ?? [])
            : e.kind === 'chooseOne'
              ? e.options.filter(isPlainOption)
              : SPELL_ONLY_KINDS.has(e.kind)
                ? []
                : [e as Effect]
    );

export const grantCastsOf = (
    effects: SpellEffect[],
    optionIndex = 0
): Array<{ effect: GrantCastEffect; index: number }> =>
    effects.flatMap((effect, index) => {
        if (effect.kind === 'grantCast') return [{ effect, index }];

        if (effect.kind !== 'chooseOne') return [];

        const option = effect.options[optionIndex] ?? effect.options[0];

        return option.kind === 'grantCast' ? [{ effect: option, index }] : [];
    });

export const hitRidersOf = (
    effects: SpellEffect[]
): Array<{ effect: HitRiderEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'hitRider' ? [{ effect, index }] : []
    );

export const grantAbilitiesOf = (
    effects: SpellEffect[],
    optionIndex = 0
): Array<{ effect: GrantAbilityEffect; slot: string }> =>
    effects.flatMap((effect, index) => {
        if (effect.kind === 'grantAbility')
            return [{ effect, slot: `${index}` }];

        if (effect.kind !== 'chooseOne') return [];

        const at = effect.options[optionIndex] ? optionIndex : 0;

        const option = effect.options[at];

        return option.kind === 'grantAbility'
            ? [{ effect: option, slot: `${index}.${at}` }]
            : [];
    });

export const anchoredZonesOf = (
    effects: SpellEffect[]
): Array<{ effect: AnchoredZoneEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'anchoredZone' ? [{ effect, index }] : []
    );

export const burstsOf = (
    effects: SpellEffect[]
): Array<{ effect: BurstEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'burst' ? [{ effect, index }] : []
    );

export const moveSummonOf = (effects: SpellEffect[]) =>
    effects.find((e) => e.kind === 'moveSummon');

export const grantSpellsOf = (
    effects: SpellEffect[]
): Array<{ effect: GrantSpellEffect; index: number }> =>
    effects.flatMap((effect, index) =>
        effect.kind === 'grantSpell' ? [{ effect, index }] : []
    );

export const moveSelfOf = (effects: SpellEffect[]) => {
    const found = effects.find((e) => e.kind === 'moveSelf');

    return found?.kind === 'moveSelf' ? found : undefined;
};

export const teleportSelfOf = (effects: SpellEffect[]) =>
    effects.find((e) => e.kind === 'teleportSelf');

export const TELEPORT_FEET_BOUNDS = [5, 1000] as const;

/** `{ cast }` feet depend on the cast SL, so before the roll only a plain number is a known range */
export const fixedTeleportFeet = (
    teleport: ReturnType<typeof teleportSelfOf>
): number | undefined =>
    typeof teleport?.feet === 'number' ? teleport.feet : undefined;

export const cellPushOf = (effects: SpellEffect[]) => {
    const found = effects.find((e) => e.kind === 'push' && e.mode === 'toCell');

    return found?.kind === 'push' ? found : undefined;
};

export const inputDiceOf = (
    effects: SpellEffect[]
): { label: string; max: number } | undefined => {
    const found = effects.find((e) => e.kind === 'inputDice');

    return found?.kind === 'inputDice'
        ? { label: found.label, max: found.max }
        : undefined;
};

export const needsOption = (effects: SpellEffect[]) =>
    effects.some((e) => e.kind === 'chooseOne');

export const optionInRange = (
    effects: SpellEffect[],
    index: number | undefined
) =>
    effects.every(
        (e) =>
            e.kind !== 'chooseOne' ||
            (index !== undefined &&
                Number.isInteger(index) &&
                index >= 0 &&
                index < e.options.length)
    );

export const chosenSpellOnly = (
    effects: SpellEffect[],
    optionIndex: number | undefined
): SpellEffect[] =>
    effects.flatMap((e) => {
        if (e.kind !== 'chooseOne')
            return SPELL_ONLY_KINDS.has(e.kind) ? [e] : [];

        const option = e.options[optionIndex ?? 0] ?? e.options[0];

        return SPELL_ONLY_KINDS.has(option.kind) ? [option] : [];
    });

export const expandChosen = (effects: SpellEffect[], index = 0): Effect[] =>
    effects.flatMap((e) =>
        e.kind === 'chooseOne'
            ? [e.options[index] ?? e.options[0]].filter(isPlainOption)
            : SPELL_ONLY_KINDS.has(e.kind)
              ? []
              : [e as Effect]
    );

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
