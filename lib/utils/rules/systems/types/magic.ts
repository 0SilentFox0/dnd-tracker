import type { SystemConditionResult } from './conditions';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { CreatureSize } from '@/lib/constants/content/monster';
import type { AppMessageKey } from '@/lib/i18n/translate/text-ref';
import type { D20Mode } from '@/lib/utils/battle/saves/types';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemData, SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    ApplyDamageConsequences,
    MitigateResult,
} from '@/lib/utils/rules/systems/types';
import type {
    CastTargeting,
    SpellMagic,
} from '@/lib/utils/spells/model/schema';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { DamageRow } from '@/types/battle/actions';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine, TextRef } from '@/types/text';

export interface TargetableCtx {
    attacker: BattleParticipant;
    target: BattleParticipant;
    participants: readonly BattleParticipant[];
    rules: Ruleset;
    map?: BattleMapConfig | null;
    rng: Rng;
}

export type TargetableResult =
    | { ok: true }
    | { ok: false; refuse: string }
    | { ok: false; blocked: LogLine[]; attacker?: BattleParticipant };

export interface CastTestCtx {
    caster: BattleParticipant;
    spell: CastableSpell;
    magic: SpellMagic;
    rules: Ruleset;
    rng: Rng;
    presetRoll?: number;
    /** Where the spell lands: the aimed cell, else the first target's cell */
    at?: GridPoint;
    /** Every target's cell (or the aimed cell); `at` is the first of them */
    targets?: readonly GridPoint[];
    /** Ids of everyone standing in the area the cast lands on (token footprints, template cells), the caster excluded */
    occupants?: readonly string[];
    /** Current battle round */
    round?: number;
    /** Everyone in the battle, so auras on others reach the cast */
    participants?: readonly BattleParticipant[];
    /** Battle map; auras with a range need it to reach anyone but their owner */
    map?: BattleMapConfig | null;
    /** The system's own input of the request, parsed by `SystemServer.schemas.castInput` */
    system?: SystemSlot;
    /** The spell's resolved targeting, for extensions that depend on its shape */
    targeting?: CastTargeting;
}

/** What an overcast adds beyond the spell's listed range, targets, area and duration; absent fields change nothing */
export interface CastExtension {
    rangeMul?: number;
    extraTargets?: number;
    areaMul?: number;
    durationMul?: number;
    /** Flat range added after `rangeMul`; also widens a touch spell */
    rangeAddFt?: number;
    /** Flat rounds added to the duration after `durationMul` */
    durationAddRounds?: number;
}

export interface CastTestResult {
    success: boolean;
    margin: number;
    overcastSteps: number;
    /** Flat damage the overcast adds; when set, `overcastSteps` no longer raises the cast level or adds dice */
    overcastDamage?: number;
    /** The extension the roll paid for; targets, range and area beyond it are dropped by the cast */
    extension?: CastExtension;
    miscast: string | null;
    details: SystemSlot;
    lines: LogLine[];
    /** Applied by the pipeline to the up-to-date caster (spent resources, banked state); `final.targets` is set when the cast dropped targets the roll could not pay for */
    casterUpdate?: (
        p: BattleParticipant,
        final?: { targets: readonly GridPoint[] }
    ) => BattleParticipant;
}

/** Why a reserve cannot cover a cast; the caller names the unit */
export interface CastShortage {
    unit: 'mana' | 'health' | 'copy' | 'charge' | 'scale';
    need: number;
    have: number;
}

export type CastResourceGate =
    | { ok: true; castLevel?: number }
    | { ok: false; error: string; shortage?: CastShortage };

export interface CastResourceChoice {
    level: number;
    /** The caster's explicit choice of the resource; absent: the default one */
    slotKey?: string;
    /** Resources kept per spell (copies, charges) pay only for this one */
    spellId?: string;
    /** The spell's own weight where the base prices by it; absent: unknown, not free */
    weight?: number;
}

/** One way to pay for a cast */
export interface CastOption {
    key: string;
    castLevel: number;
    /** What is left of the reserve this option draws from, in its own units */
    left: number;
    /** How much of it one cast takes */
    cost: number;
    label: TextRef;
}

/** What a cast spends (spell slots); a system without one lets every cast through */
export interface RuleSystemMagicResource {
    /** The caster chooses which slot to cast from (a request's `slotKey` is validated only for these); others spend the default one */
    picksSlot(caster: BattleParticipant): boolean;
    /** `castLevel` is set when the choice raises the cast above the spell's level */
    canCast(
        caster: BattleParticipant,
        choice: CastResourceChoice
    ): CastResourceGate;
    spend(
        caster: BattleParticipant,
        choice: CastResourceChoice
    ): BattleParticipant;
    /** Key of the slot a cast of `level` would spend; undefined when none can pay for it */
    slotKeyFor(caster: BattleParticipant, level: number): string | undefined;
    /** Caption of a pool that has a name of its own; absent = captioned by its level */
    poolLabel?(key: string): AppMessageKey | undefined;
    /** The caster still has something to cast with */
    hasAvailable(caster: BattleParticipant): boolean;
    /** What can be chosen for this cast, cheapest first; only what the caster can pay */
    options?(
        caster: BattleParticipant,
        choice: CastResourceChoice
    ): CastOption[];
    /** Size of the reserve left; paying a cast makes it smaller, one that cannot be paid twice over does not */
    remaining?(caster: BattleParticipant): number;
    /** Level the difference between two states of the caster paid for, null when nothing was paid; `choice` settles what the difference alone cannot tell */
    paidLevel?(
        before: BattleParticipant,
        after: BattleParticipant,
        choice?: CastResourceChoice
    ): { level: number; key?: string } | null;
    /** Keys of the slot pools a short rest restores */
    breatherPools?: readonly string[];
}

export interface CastReactionOffer {
    reactorId: string;
    label: AppMessageKey;
}

export interface CastReactionArgs {
    casterId: string;
    /** State before the cast: positions, who is alive, reaction budget */
    participants: BattleParticipant[];
    rules: Ruleset;
    map: BattleMapConfig | null | undefined;
    round: number;
}

/** Lets other participants answer a successful tested cast before it lands */
export interface RuleSystemCastReaction {
    /** Cheap prefilter before the probe cast; false = no window */
    mayReact(args: CastReactionArgs): boolean;
    /** `resolved` = participants after the probe cast (the system reads its own state of the caster) */
    open(
        args: CastReactionArgs & { resolved: BattleParticipant[] }
    ): { offers: CastReactionOffer[]; data: SystemSlot } | null;
    /** One reactor's answer, rolled on the server; `cancelled` = the cast has no effect */
    answer(
        args: CastReactionArgs & {
            reactorId: string;
            data: SystemSlot;
            rng: Rng;
        }
    ): {
        participants: BattleParticipant[];
        lines: LogLine[];
        cancelled: boolean;
    };
}

export interface ResistTestCtx {
    target: BattleParticipant;
    caster: BattleParticipant;
    participants: readonly BattleParticipant[];
    test: string;
    difficulty?: string;
    opposed?: boolean;
    /** The target's test loses 1 SL per this many SL of the cast */
    slPenaltyPer?: number;
    castSl: number;
    rules: Ruleset;
    map?: BattleMapConfig | null;
    rng: Rng;
    presetRoll?: number;
}

export interface ResistTestResult {
    passed: boolean;
    lines: LogLine[];
}

/** Casting-test magic: the cast is a roll with a miscast, not a spent resource */
export interface RuleSystemTestedMagic {
    /** Ingredients are optional: spending one cancels the miscast instead of gating the cast */
    ingredients?: 'avert';
    /** Drops the miscast of a cast that used an ingredient */
    avert(
        cast: CastTestResult,
        who: { name: string; spell: string }
    ): CastTestResult;
    castTest(ctx: CastTestCtx): CastTestResult;
    /** The extension a request declares before the roll, for validating targets, range and area */
    declaredExtension?(ctx: {
        system?: SystemSlot;
        magic: SpellMagic;
        rules: Ruleset;
        targeting?: CastTargeting;
    }): CastExtension | undefined;
    /** Numbers a caster sees before rolling: casting number of the spell, casting and channelling targets, banked SL and armour penalty */
    castPreview(
        caster: BattleParticipant,
        magic?: SpellMagic,
        rules?: Ruleset
    ): SystemData;
    channel(
        p: BattleParticipant,
        ctx: { rules: Ruleset; rng: Rng; presetRoll?: number }
    ): {
        participant: BattleParticipant;
        lines: LogLine[];
        miscast: 'minor' | 'major' | null;
    };
    miscast(
        ps: BattleParticipant[],
        casterId: string,
        kind: string,
        ctx: {
            round: number;
            rng: Rng;
            rules: Ruleset;
            applyDamage: ApplyDamageConsequences;
            presetRoll?: number;
        }
    ): SystemConditionResult;
    attribute(
        ps: BattleParticipant[],
        targetIds: string[],
        magic: SpellMagic,
        round: number,
        rules?: Ruleset,
        cast?: {
            sl?: number;
            casterId?: string;
            rng?: Rng;
            map?: BattleMapConfig | null;
            /** The cast spell's effects, for system effects that act at the attribute step */
            effects?: readonly { kind: string }[];
            /** Targets that took damage from this cast */
            woundedIds?: readonly string[];
        }
    ): SystemConditionResult;
    /** Token badge for banked channelling */
    badge(p: BattleParticipant): ActiveEffect | null;
    reaction?: RuleSystemCastReaction;
    /** Resolves a spell's `systemTest` resolution for one target */
    resistTest?(ctx: ResistTestCtx): ResistTestResult;
}

export interface SustainResult {
    participants: BattleParticipant[];
    messages: LogLine[];
}

/** Binds the duration of a spell's effects, objects, zones and grants to its caster (5e concentration) */
export interface RuleSystemSustain {
    /** The cast has to be held: the rule is on and the spell asks for it; `lasting` is false for a spell with no part that outlives the cast */
    holds(
        rules: Ruleset,
        spell: { concentration?: boolean; casting?: { magic?: SpellMagic } },
        lasting: boolean
    ): boolean;
    holding(p: BattleParticipant): boolean;
    /** Binds the cast to its caster; what they held before ends where only one cast can be held */
    begin(
        ps: BattleParticipant[],
        hold: {
            casterId: string;
            castId: string;
            spellName: string;
            rounds: number;
            round?: number;
            /** Tested magic of the held spell */
            magic?: SpellMagic;
            rules?: Ruleset;
        }
    ): SustainResult;
    /** Ends the held cast with everything bound to it */
    drop(
        ps: BattleParticipant[],
        casterId: string,
        reason: LogLine
    ): SustainResult;
    /** Binds the effects the cast just added to the caster's hold */
    tag(
        before: BattleParticipant[],
        after: BattleParticipant[],
        tag: NonNullable<ActiveEffect['concentrationOf']>,
        abilityKey: string
    ): BattleParticipant[];
    /** A zone, object, form or grant bound to a hold is alive while the hold is; an untagged one always is */
    anchorLive(
        ps: BattleParticipant[],
        tag: NonNullable<ActiveEffect['concentrationOf']> | undefined
    ): boolean;
    /** Ends a hold the caster can no longer keep because an effect bars spellcasting */
    dropBarred?(ps: BattleParticipant[], rules: Ruleset): SustainResult;
    /** Ends a hold whose effects, zones, objects and grants are all gone */
    dropOrphaned(
        ps: BattleParticipant[],
        map?: BattleMapConfig | null,
        round?: number
    ): SustainResult;
}

/** The part of a spell the system hooks read; a chosen spell and a castable one both fit */
export interface SpellPowerSource {
    name: string;
    definition: {
        damageBonus?: number;
        casting?: { magic?: SpellMagic };
        effects: readonly { kind: string; damageType?: string }[];
    };
}

export interface SpellAttackRollCtx {
    mode: D20Mode;
    rng: () => number;
    /** A roll the player already made */
    presetRoll?: number;
    /** Roll bonus and target armor class */
    bonus: number;
    ac: number;
    /** Roll at or above which the hit is critical, and at or below which it always misses */
    critOn: number;
    fumbleOn: number;
}

export interface SpellAttackRoll {
    roll: number;
    rolls: number[];
    crit: boolean;
    fumble: boolean;
    hit: boolean;
}

export interface RuleSystemSpellWeight {
    /** 0 is free */
    of(
        spell: { level: number; casting?: { magic?: SpellMagic } },
        rules: Ruleset
    ): number;
    label: AppMessageKey;
    /** The maximum of mana where the campaign names no formula */
    defaultMax: { formula: string };
}

export interface RuleSystemMagic {
    resource?: RuleSystemMagicResource;
    /** A base whose spell level says too little: a campaign's price follows this instead of the level */
    spellWeight?: RuleSystemSpellWeight;
    /** A spell the base pays for itself: no campaign payment, copies, charges or health on a shortfall */
    ownPay?(spell: {
        id: string;
        level: number;
        casting?: object | null;
    }): RuleSystemMagicResource | undefined;
    /** Attack roll of a spell against a target; absent means the base has none and a spell with an attack hits without a roll */
    attackRoll?(ctx: SpellAttackRollCtx): SpellAttackRoll;
    /** Natural result of a save roll that decides it outright; null for any other roll */
    saveCrit?(roll: number): 'success' | 'fail' | null;
    /** Die size the client rolls for a spell attack; absent means the client rolls none */
    attackDice?: number;
    /** Die size the client rolls for a target's saving throw against a spell; absent means the client rolls none */
    saveDice?: number;
    sustain: RuleSystemSustain;
    /** Base of a spell save DC from the campaign rules; absent means the section default */
    saveDcBase?(rules: Ruleset): number;
    /** Save DC of a spell; `ability` overrides the caster's spellcasting ability; undefined = no save exists */
    saveDc(
        caster: BattleParticipant,
        ability: AbilityKey | undefined,
        base: number
    ): number | undefined;
    upcast: { steps(spellLevel: number, castLevel: number): number };
    /** Ability modifier added to a spell's damage when the spell asks for it; none means no modifier */
    spellAbilityMod?(
        caster: BattleParticipant
    ): { mod: number; label: string; key?: AbilityKey } | null;
    /** Attack roll bonus of a spell (`weapon`: the spell makes a weapon attack); absent means the caster's own stored bonus or 0 */
    spellAttackBonus?(
        caster: BattleParticipant,
        weapon: boolean,
        ability?: AbilityKey
    ): number;
    /** Dice of a spell for this caster; null means the caster is not covered and the default dice apply */
    casterDice?(
        caster: BattleParticipant,
        spell: {
            dice: number;
            level?: number;
            dieSides?: number | null;
            upcastDice?: number | null;
            fixedDice?: boolean;
        },
        castLevel?: number
    ): { count: number; sides: number } | null;
    tested?: RuleSystemTestedMagic;
    /** Flat power of a damaging or healing spell, replacing its dice; undefined = the dice model */
    spellPower?(ctx: {
        caster: BattleParticipant;
        spell: SpellPowerSource;
        overcastDamage: number;
        rules: Ruleset;
    }): { heal: number; damage: number; breakdown: DamageRow[] } | undefined;
    /** Whether the target carries a system-defined tag named by a spell's target filter */
    targetHasTag?(target: BattleParticipant, tag: string): boolean;
    /** The target's size on the 5e scale when the system models size its own way; undefined = core fallback */
    targetSize?(target: BattleParticipant): CreatureSize | undefined;
    /** Whether a hostile actor may aim an attack or spell at the target: a refusal, or a failed test that blocks without spending the action */
    targetable?(ctx: TargetableCtx): TargetableResult;
    /** Per-target soak of a spell's damage; undefined = the generic resistance path alone */
    soakSpellDamage?(ctx: {
        caster: BattleParticipant;
        target: BattleParticipant;
        amount: number;
        spell: SpellPowerSource;
        /** Details of the cast roll (`CastTestResult.details`) */
        castDetails?: SystemSlot;
        rules: Ruleset;
        rng: Rng;
        participants?: BattleParticipant[];
    }): MitigateResult | undefined;
    /** Derived save DC and attack bonus of a caster; none means the system has no such derivation */
    spellcasting?(
        input: SpellcastingInput
    ): { saveDC: number; attackBonus: number } | null;
}

export interface SpellcastingInput {
    level: number;
    ability: string | null | undefined;
    scores: Record<AbilityKey, number>;
    rules: Ruleset;
}
