import type {
    InitiativeScore,
    OffTurnActionRules,
    RuleSystemActions,
    RuleSystemReactions,
} from './actions';
import type { RuleSystemAttackHooks } from './attack-hooks';
import type {
    AttackAbilityResult,
    AttacksOf,
    DamagePart,
    DamageScale,
    DamageScaleKind,
    ReachRules,
    SecondaryAttackRules,
    TuneAttacks,
} from './attacks';
import type {
    AfterAttackHook,
    DamageCtx,
    DamagedHook,
    DamageResult,
    MitigateDamageInput,
    MitigateStep,
    ResolveAttackCtx,
    ResolvedAttack,
    RuleSystemHitModel,
    ZeroHpCtx,
} from './hit';
import type { ActionDetailsView } from './sheet';
import type { RuleSystemTurn } from './turn';

import type { AppMessageKey } from '@/lib/i18n/translate/text-ref';
import type { Amount, StaticEffect } from '@/lib/utils/abilities/schema';
import type { RollMode } from '@/lib/utils/battle/attack/bonus-math';
import type { Degree } from '@/lib/utils/battle/common/degree';
import type { DamageConsequencesResult } from '@/lib/utils/battle/damage/consequences';
import type { ActionUse } from '@/lib/utils/battle/economy/types';
import type { DieFx } from '@/lib/utils/battle/fx/dice/types';
import type {
    RuleSystemProficiency,
    RuleSystemSaves,
} from '@/lib/utils/battle/saves/types';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import type { Rng } from '@/lib/utils/common/rng';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    ArmourGear,
    SystemInputCtx,
} from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { CritCatalog } from '@/types/battle/crits';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine, TextArg, TextRef } from '@/types/text';

export interface RuleSystemActionDetails {
    /** Same reference when nothing is hidden; undefined drops the slot */
    redact(
        details: SystemSlot,
        view: ActionDetailsView
    ): SystemSlot | undefined;
    /** Details reveal something only the actor's side may see (a miscast) */
    actorSecret(details: SystemSlot): boolean;
    /** Applied to every line a player receives; idempotent */
    redactLine(line: LogLine, knows: (name: TextArg) => boolean): LogLine;
    /** One group of one throw; [] when nothing was thrown */
    diceFx(details: SystemSlot): DieFx[];
    /** The cast did not take effect */
    failed(details: SystemSlot): boolean;
}

export interface LairRules {
    /** Lair actions the participant has, offered next to its legendary ones */
    abilities(p: BattleParticipant): ResolvedAbility[];
    /** Why the lair action cannot be used now; null when it can */
    blocker(p: BattleParticipant, round: number, key: string): LogLine | null;
    /** Records that the lair action `key` was used in `round` */
    spend(p: BattleParticipant, round: number, key: string): BattleParticipant;
    /** The DM moves the creature into or out of its lair */
    toggle(p: BattleParticipant, active: boolean): BattleParticipant;
    /** The participant may be moved into or out of a lair */
    present(p: BattleParticipant): boolean;
    /** Log line of the DM moving the creature into or out of its lair */
    toggleRef(active: boolean, name: string): TextRef;
    /** Message key of the refusal to use a lair action as a plain ability */
    rejectKey: string;
}

export interface InspirationRules {
    /** How the die shows up in the roll-mode reasons */
    label: TextRef;
    /** The campaign's switch for the token */
    enabled(rules: Ruleset): boolean;
    available(p: BattleParticipant): boolean;
    spend(p: BattleParticipant): BattleParticipant;
}

export type CritRules = Pick<
    Ruleset['criticals'],
    'critOn' | 'fumbleOn' | 'effects'
>;

export interface HeldDie {
    effectId: string;
    die: number;
}

export interface HeldDieRules {
    /** `ActiveEffect.effects[].type` that carries the die size as its value */
    effectType: string;
    /** Die size of a granted amount: a number, a "D6"/"1d8" string, or a resolved formula result */
    sizeOf(amount: Amount, resolved: number): number;
    /** The biggest die the participant holds */
    held(p: BattleParticipant): HeldDie | null;
    /** Removes the spent die's effect from its holder */
    consume(
        ps: BattleParticipant[],
        holderId: string,
        effectId: string
    ): BattleParticipant[];
}

export type ActionAssertCtx =
    | {
          kind: 'attack';
          actor: BattleParticipant;
          attack: BattleAttack;
          targets: BattleParticipant[];
          participants: BattleParticipant[];
          map?: BattleMapConfig | null;
          rules?: Ruleset;
      }
    | {
          kind: 'cast';
          actor: BattleParticipant;
          magic?: SpellMagic;
          rules: Ruleset;
      };

export type RollVerdict = 'hit' | 'crit' | 'miss' | 'critFail';

/** A roll made on the client, to be judged before the server answers */
export interface RollPrediction {
    attacker: BattleParticipant;
    target: BattleParticipant;
    attack: BattleAttack;
    order: BattleParticipant[];
    round: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
    roll: { die: number; second?: number; mode: RollMode };
}

export interface RuleSystemCombat {
    /** Critical-hit thresholds and effects of the campaign rules; absent means the neutral defaults */
    crit?(rules: Ruleset): CritRules;
    /** Effects a critical may bring; absent means a critical brings none */
    critCatalog?(rules: Ruleset): CritCatalog;
    /** Whether a won battle awards XP on its own; absent means never */
    autoXp?(rules: Ruleset): boolean;
    details?: RuleSystemActionDetails;
    /** Validates the system's input of an attack or a cast before it runs */
    input?: { assert(system: SystemSlot, ctx: SystemInputCtx): void };
    /** Rejects an attack or a cast the actor's state forbids, or waives the Action a cast costs; absent means none */
    assertAction?(ctx: ActionAssertCtx): { waivesAction: true } | void;
    /** A second attack with another weapon; absent means never */
    secondaryAttack?: SecondaryAttackRules;
    /** The attacker cannot use this attack right now (e.g. a disarmed hand); absent means never */
    attackBlocked?(
        attacker: BattleParticipant,
        attack: BattleAttack,
        rules: Ruleset
    ): boolean;
    /** Lair actions and the lair toggle; absent means none */
    sceneActions?: LairRules;
    /** Actions outside the creature's own turn; absent means none */
    offTurnActions?: OffTurnActionRules;
    /** Ability of an attack and its roll and damage modifiers; absent means the attack type's default ability */
    attackAbility?(
        p: BattleParticipant,
        attack: BattleAttack,
        participants: BattleParticipant[]
    ): AttackAbilityResult;
    /** Melee reach and ranged-attack penalties; absent means one cell and no penalties */
    reach?: ReachRules;
    /** Extra dice and flat damage of an attack, base first, then modules */
    damageParts?: readonly DamagePart[];
    /** Scales the whole damage of an attack or a spell by who deals it, before the target's protection; null and absent leave it as it is */
    damageScale?(
        p: BattleParticipant,
        damage: number,
        kind: DamageScaleKind
    ): DamageScale | null;
    /** A die a participant holds and may add to a failed test; absent means none */
    heldDie?: HeldDieRules;
    /** A spendable boost to one attack roll; absent means none */
    rerollToken?: InspirationRules;
    /** Who judges an attack: the client rolls and the server checks vs AC, or the server resolves the whole test */
    judge: 'client' | 'server';
    /** What a client-judged roll comes to; every base with `judge: 'client'` has it */
    predictRoll?(input: RollPrediction): RollVerdict;
    /** Advantage and disadvantage roll a second die; absent = one die decides */
    secondDie?: true;
    attack?: RuleSystemAttackHooks;
    /** Attack roll of a zone trigger against one target; absent means a zone attack hits without a roll */
    zoneAttack?(ctx: { rng: () => number; bonus: number; ac: number }): {
        roll: number;
        hit: boolean;
    };
    /** Whether terrain cover also counts against spell attacks and Dexterity saves; absent means weapon attacks only */
    coverVsEffects?(rules: Ruleset): boolean;
    /** Whether resistances also cut the damage of abilities; absent means only that of attacks and spells */
    resistsAbilityDamage?(rules: Ruleset): boolean;
    dice: number;
    attacksOf?: AttacksOf;
    tuneAttacks?: TuneAttacks;
    participantFields?(
        row: { characteristics?: unknown },
        gear?: ArmourGear,
        rules?: Ruleset
    ): SystemSlot;
    /** Ranks participants with equal initiative: higher wins */
    tieBreak(p: BattleParticipant): number;
    /** A turn of several actions that is the base's own, without the campaign's section */
    actionRules?: Pick<ActionBudgetsRules, 'budgets' | 'costs' | 'limits'> & {
        /** 'lose': another paid act closes the cells bought and not walked; absent means 'keep' */
        moveRest?: 'keep' | 'lose';
    };
    /** What the campaign may put a price on; absent: the base's turn cannot be changed */
    actionUses?: readonly {
        use: ActionUse;
        label: AppMessageKey;
        move?: true;
    }[];
    /** Absent means neither a bonus action nor a reaction */
    actionEconomy?: { bonusAction: boolean; reaction: boolean };
    resolveAttack(ctx: ResolveAttackCtx): ResolvedAttack;
    /** Re-judges a hit after a reaction raised the defence; absent = hit-changing reactions are not offered */
    rejudgeHit?(input: {
        total: number;
        critical: boolean;
        fumble: boolean;
        attackerId: string;
        target: BattleParticipant;
        participants: BattleParticipant[];
        attackerExtra?: StaticEffect[];
        targetExtra?: StaticEffect[];
    }): { isHit: boolean; defenseValue: number };
    /** The roll recorded for an attack that never happened (the target or the attacker dropped out first) */
    abortedRoll(ctx: ResolveAttackCtx): AttackRollResult;
    /** Characteristic and base target an attack is rolled against, before situational modifiers (percentile systems only) */
    attackTarget?(
        attacker: BattleParticipant,
        attack: BattleAttack,
        rules: Ruleset
    ): { label: LogLine; target: number };
    /** Crit-dice rule and, when `ctx.hit` is set, the system's own damage mitigation of that hit */
    damage(ctx: DamageCtx): DamageResult;
    /** Softens (or raises) damage that skips `damage` and the spell soak, after resistances */
    mitigate?(
        input: MitigateDamageInput
    ): { amount: number; steps: MitigateStep[] } | undefined;
    /** Net percent of the non-immune resistance (+) and vulnerability (−) flags matching a hit; absent means they add up */
    combineResistance?(percents: readonly number[], rules: Ruleset): number;
    /** A tick of damage over time counts only the hit points it took; absent means its overkill counts too */
    tickCountsLostOnly?: true;
    /** Falling to 0 HP (dying, death, unconsciousness); `ctx.manual` is a DM status change settled the same way */
    onZeroHp(ctx: ZeroHpCtx): DamageConsequencesResult;
    onDamaged?: readonly DamagedHook[];
    /** Core sets Unconscious the moment HP hits 0; `false` leaves the status to `onZeroHp` (absent means true) */
    autoUnconsciousAtZero?(rules: Ruleset): boolean;
    /** A participant raised above 0 HP (heal, victory revive) leaves the system's dying state */
    onRevived?(p: BattleParticipant): BattleParticipant;
    /** Stays down above 0 HP (healing, DM HP edits and status settling never raise it) */
    keepsDown?(p: BattleParticipant): boolean;
    /** A downed participant still in the fight (d20: dying, not stable); its side has not lost yet */
    holdsOn?(p: BattleParticipant): boolean;
    turn?: RuleSystemTurn;
    /** Absent means `noActions` */
    actions?: RuleSystemActions;
    /** Absent means `noReactions` */
    reactions?: RuleSystemReactions;
    saves?: RuleSystemSaves;
    /** Degrees of success of saves and checks; `natural` is the die of a single-die roll. Absent: pass or fail */
    degree?(input: {
        total: number;
        target: number;
        natural: number | null;
        rules: Ruleset;
    }): Degree;
    proficiency?: RuleSystemProficiency;
    /** Hooks after each strike of an attack, base first, then modules */
    afterAttack?: readonly AfterAttackHook[];
    /** Base score before flat modifiers; `roll`/`die` are null when nothing was rolled (static mode, pinned) */
    initiative(
        p: BattleParticipant,
        ctx: {
            rules: Pick<Ruleset, 'initiative'> &
                Partial<Pick<Ruleset, 'edition'>>;
            rng: Rng;
            roll?: boolean;
        }
    ): InitiativeScore;
    /** Starting values the participant builders use instead of the d20 sheet columns */
    baseStats?(
        row: { characteristics?: unknown },
        gear: ArmourGear | undefined,
        rules: Ruleset
    ): {
        initiative: number;
        speed: number;
    };
    /** Balance: hit chance from offense/defense numbers (instead of d20 to-hit vs AC) and expected damage per hit against a reference target; absent means `noHitModel` */
    hitModel?: RuleSystemHitModel;
    /** Edition-dependent variant of `hitModel` for a campaign's rules */
    hitModelFor?(rules: Pick<Ruleset, 'system'>): RuleSystemHitModel;
}
