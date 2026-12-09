import type { Characteristics } from './characteristics/keys';
import type { SheetWfrpBlock } from './characteristics/sheet-block';
import type { WfrpParticipantStats } from './combat/participant';
import { WEAPON_REACHES } from './equipment/constants';
import { qualityList } from './equipment/guard';
import type { QualityRef } from './equipment/qualities';
import type { WfrpWeaponStats } from './equipment/stats';
import { readSpellState, type WfrpSpellState } from './magic/spell-state';
import type {
    PercentileAttackDetails,
    PercentileCastDetails,
} from './percentile/details';
import { type BreathKind, isBreath } from './trait-kinds';

import { isRecord } from '@/lib/utils/common/is-record';
import { defineSlot } from '@/lib/utils/rules/systems/slot';
import type { ParticipantSide } from '@/types/battle';

// Persisted slot payloads are written by this system; only the top-level shape is checked on read
const shapeOf = <T>(raw: Record<string, unknown>): T => raw as unknown as T;

export type WfrpHand = 'main' | 'off';

type WeaponReach = NonNullable<WfrpWeaponStats['reach']>;

export interface WfrpAttackSlot {
    qualities: QualityRef[];
    flaws: QualityRef[];
    noSb?: boolean;
    magical?: true;
    /** Hand the weapon is held in; absent for trait, unarmed and spell attacks */
    hand?: WfrpHand;
    /** Weapon group, picks the Melee/Ranged skill speciality */
    group?: string;
    /** Needs both hands, canon gear only: unusable with either arm disabled (p164) */
    twoHanded?: true;
    /** Weapon reach, canon gear only (p300) */
    reach?: WeaponReach;
    /** Blade weapon, canon gear only: Trap Blade can catch it (p305) */
    bladed?: true;
    /** Trait attack made as a free attack: no Size damage bonus (p360) */
    free?: true;
    /** Breath type of a creature's breath attack (p358) */
    breath?: BreathKind;
}

// Legacy rows stored `hand: true` (main) and `offHand: true` (off)
function handOf(raw: Record<string, unknown>): WfrpHand | undefined {
    if (raw.hand === 'main' || raw.hand === 'off') return raw.hand;

    if (raw.offHand === true) return 'off';

    return raw.hand === true ? 'main' : undefined;
}

export const ATTACK_SLOT = defineSlot<WfrpAttackSlot>('wfrp', (raw) => {
    if (!isRecord(raw)) return undefined;

    const qualities = qualityList(raw.qualities);

    const flaws = qualityList(raw.flaws);

    if (!qualities || !flaws) return undefined;

    return {
        qualities,
        flaws,
        ...(typeof raw.group === 'string' && { group: raw.group }),
        ...(typeof raw.reach === 'string' &&
            (WEAPON_REACHES as readonly string[]).includes(raw.reach) && {
                reach: raw.reach as WeaponReach,
            }),
        ...(raw.twoHanded === true && { twoHanded: true as const }),
        ...(raw.bladed === true && { bladed: true as const }),
        ...(raw.noSb === true && { noSb: true }),
        ...(raw.free === true && { free: true as const }),
        ...(isBreath(raw.breath) && { breath: raw.breath }),
        ...(raw.magical === true && { magical: true as const }),
        ...(handOf(raw) && { hand: handOf(raw) }),
    };
});

export interface WfrpParticipantSlot {
    characteristics: Characteristics;
    stats: WfrpParticipantStats;
}

export const PARTICIPANT_SLOT = defineSlot<WfrpParticipantSlot>(
    'wfrp',
    (raw) =>
        isRecord(raw) && isRecord(raw.characteristics) && isRecord(raw.stats)
            ? shapeOf<WfrpParticipantSlot>(raw)
            : undefined
);

export const SHEET_SLOT = defineSlot<SheetWfrpBlock>('wfrp', (raw) =>
    isRecord(raw) ? shapeOf<SheetWfrpBlock>(raw) : undefined
);

export interface WfrpActionSlot {
    attack?: PercentileAttackDetails;
    cast?: PercentileCastDetails;
}

export const ACTION_SLOT = defineSlot<WfrpActionSlot>('wfrp', (raw) => {
    if (!isRecord(raw)) return undefined;

    const attack = isRecord(raw.attack)
        ? shapeOf<PercentileAttackDetails>(raw.attack)
        : undefined;

    const cast = isRecord(raw.cast)
        ? shapeOf<PercentileCastDetails>(raw.cast)
        : undefined;

    return attack || cast
        ? { ...(attack && { attack }), ...(cast && { cast }) }
        : undefined;
});

export type SceneMomentum = Partial<Record<ParticipantSide, true>>;

export const SCENE_SLOT = defineSlot<SceneMomentum>('wfrp', (raw) => {
    if (!isRecord(raw)) return undefined;

    return Object.fromEntries(
        Object.entries(raw).filter(([, v]) => v === true)
    ) as SceneMomentum;
});

export type WfrpMoveMode = 'run' | 'sprint' | 'charge' | 'flee';

export interface WfrpParticipantState extends WfrpSpellState {
    fortune?: number;
    /** Current Fate where Fate is its own pool (canon5e) */
    fate?: number;
    /** Personal Momentum, canon5e only (p168) */
    momentum?: true;
    /** Fled the fight alive through Fate "Not Today" (p133), canon5e */
    outOfFight?: true;
    /** Spent Momentum on the second weapon's attack this turn (p167) */
    momentumAttack?: true;
    /** A War Wizard cast spent this turn's magic: no more casting or channelling (canon5e) */
    noMagicThisTurn?: true;
    /** Hand of the last weapon attack this turn, or `cast` after a spell (p167) */
    lastHand?: WfrpHand | 'cast';
    /** A melee attack hit this turn: the Parry weapon's second attack is then unopposed (p304), canon gear */
    meleeHit?: true;
    /** Spell-granted Fortune/Fate that falls away at `untilRound`; only what is still unspent is taken back */
    fortuneTemp?: { pool: 'fortune' | 'fate'; n: number; untilRound: number }[];
    channelledSl?: number;
    /** Channelled this turn, so the pool needs no upkeep test (canon5e, p236) */
    channelledNow?: true;
    /** SL lost to a channelling mishap: the next miscast roll gets +10 per SL (canon5e, p236) */
    miscastSl?: number;
    /** The spell cast last, until the caster's next turn: read by the reactive Dispel window (canon5e, p237) */
    lastCast?: LastCast;
    /** Persistent Dispel in progress: SL gathered against the held spell (canon5e, p237) */
    dispelProgress?: { targetId: string; castId: string; progress: number };
    /** Round of the last reactive Dispel attempt: one per round (canon5e, p237) */
    dispelRound?: number;
    /** Strength of the Entangled hold, to be beaten by an Opposed Strength Test (p186) */
    entangledStrength?: number;
    /** Movement chosen this turn, canon5e (p163); a Charge limits attacks to melee */
    moveMode?: WfrpMoveMode;
    /** Aimed at this target; the next attack gains the Aim bonus (canon actionsModel) */
    aim?: { targetId: string };
    /** Round of the last Action taken, for end-of-turn expiry of stances and aiming */
    actLastRound?: number;
    /** Defensive stance: the skill the fighter parries or dodges with until its next turn */
    defensive?: { skill: string };
    /** Attack journal: round-starts an engagement with each foe still lasts, keyed by foe id (canon actionsModel) */
    engagedWith?: Record<string, number>;
    /** Locked in a grapple, `holder` marks the one holding */
    grapple?: { with: string; holder: boolean };
    /** Wounds from fire; a regenerating creature cannot heal them (p358) */
    fireWounds?: number;
    /** Breath: the attacker's one roll shared by every target of the volley (p358) */
    breathRoll?: { attackId: string; roll: number; seen: string[] };
    /** Wear taken by each weapon, keyed by attack id */
    weaponWear?: Record<string, number>;
    /** Oops: act last in the next round; the round-start hook moves the fighter to the end and clears it */
    actLastNext?: true;
    /** Oops: initiative slot the fighter returns to once its act-last round has passed */
    actLastSlot?: number;
    /** Oops -1 SL on every test: `next` until the next round begins, then `now` for that whole round */
    oopsPenalty?: 'next' | 'now';
    /** Riding a mount (DM switch): its id and Strength Bonus, which a mounted Charge uses (p168) */
    mounted?: { mountId: string; sb?: number };
    /** Critical Wounds taken this battle, canon5e (p172) */
    critWounds?: number;
    /** Rounds left before a critically wounded, unconscious fighter dies (p172) */
    dyingRounds?: number;
    sin?: number;
    /** Bearers of an attack gate this fighter failed against this turn: they cannot be picked again until its turn ends (p221) */
    gateFailed?: string[];
    /** Under a Malignant Influence: a Minor miscast becomes Major, canon5e (p237) */
    malignant?: true;
    conditionTests?: string[];
    psychologyTested?: Partial<Record<string, number>>;
    /** Unresolved Fear by source id, canon5e (p183): SL gathered so far toward `rating`, `round` of the last roll */
    fear?: Record<string, FearEntry>;
    /** In a Frenzy, canon5e (p184) */
    frenzy?: true;
    /** Round of the last Willpower test to enter a Frenzy: one try per turn */
    frenzyTried?: number;
    /** Hatred (must attack the group) or Animosity (`kind`: must insult or attack it) the fighter failed to master, canon5e (p183-184); `round` is when it took hold */
    compelled?: Record<string, CompelEntry>;
    /** Hatred group whose member this fighter killed: its `slAfterKill` Hatred then gives +2 SL (p227) */
    hatredKill?: string;
    /** The War Leader whose Leadership Test replaces Cool for this fighter's next Fear tests (p128) */
    fearTestBy?: string;
    /** Conditions whose once-per-encounter guard already fired this battle */
    guardUsed?: Partial<Record<string, true>>;
    /** Once-per-session talent powers spent since the last session reset (ability keys) */
    sessionUsed?: string[];
}

export interface LastCast {
    spell: string;
    sl: number;
    at?: { x: number; y: number };
    targets?: { x: number; y: number }[];
    critBonus?: 'criticalDamage' | 'totalPower' | 'unstoppableForce';
}

export interface CompelEntry {
    group: string;
    round: number;
    kind?: 'animosity';
}

export interface FearEntry {
    rating: number;
    sl: number;
    round: number;
}

const finite = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v);

const numberMap = (v: unknown): Record<string, number> | undefined =>
    isRecord(v)
        ? (Object.fromEntries(
              Object.entries(v).filter(([, n]) => finite(n))
          ) as Record<string, number>)
        : undefined;

const readFlags = (
    raw: Record<string, unknown>
): Partial<WfrpParticipantState> => {
    return {
        ...(finite(raw.fortune) && { fortune: raw.fortune }),
        ...(finite(raw.fate) && { fate: raw.fate }),
        ...(Array.isArray(raw.gateFailed) && {
            gateFailed: raw.gateFailed.filter(
                (v): v is string => typeof v === 'string'
            ),
        }),
        ...(Array.isArray(raw.sessionUsed) && {
            sessionUsed: raw.sessionUsed.filter(
                (v): v is string => typeof v === 'string'
            ),
        }),
        ...(Array.isArray(raw.fortuneTemp) && {
            fortuneTemp: raw.fortuneTemp.flatMap((t: unknown) =>
                isRecord(t) &&
                (t.pool === 'fortune' || t.pool === 'fate') &&
                finite(t.n) &&
                finite(t.untilRound)
                    ? [{ pool: t.pool, n: t.n, untilRound: t.untilRound }]
                    : []
            ),
        }),
        ...(raw.momentum === true && { momentum: true as const }),
        ...(raw.outOfFight === true && { outOfFight: true as const }),
        ...(raw.momentumAttack === true && {
            momentumAttack: true as const,
        }),
        ...(raw.noMagicThisTurn === true && {
            noMagicThisTurn: true as const,
        }),
        ...((raw.lastHand === 'main' ||
            raw.lastHand === 'off' ||
            raw.lastHand === 'cast') && { lastHand: raw.lastHand }),
        ...(raw.meleeHit === true && { meleeHit: true as const }),
        ...(finite(raw.channelledSl) && { channelledSl: raw.channelledSl }),
        ...(raw.channelledNow === true && {
            channelledNow: true as const,
        }),
        ...(finite(raw.miscastSl) && { miscastSl: raw.miscastSl }),
    };
};

const readCast = (
    raw: Record<string, unknown>
): Partial<WfrpParticipantState> => {
    return {
        ...(isRecord(raw.lastCast) &&
            typeof raw.lastCast.spell === 'string' &&
            finite(raw.lastCast.sl) && {
                lastCast: {
                    spell: raw.lastCast.spell,
                    sl: raw.lastCast.sl,
                    ...(isRecord(raw.lastCast.at) &&
                        finite(raw.lastCast.at.x) &&
                        finite(raw.lastCast.at.y) && {
                            at: {
                                x: raw.lastCast.at.x,
                                y: raw.lastCast.at.y,
                            },
                        }),
                    ...(Array.isArray(raw.lastCast.targets) && {
                        targets: raw.lastCast.targets.flatMap((t: unknown) =>
                            isRecord(t) && finite(t.x) && finite(t.y)
                                ? [{ x: t.x, y: t.y }]
                                : []
                        ),
                    }),
                    ...((raw.lastCast.critBonus === 'criticalDamage' ||
                        raw.lastCast.critBonus === 'totalPower' ||
                        raw.lastCast.critBonus === 'unstoppableForce') && {
                        critBonus: raw.lastCast.critBonus,
                    }),
                },
            }),
        ...(isRecord(raw.dispelProgress) &&
            typeof raw.dispelProgress.targetId === 'string' &&
            typeof raw.dispelProgress.castId === 'string' &&
            finite(raw.dispelProgress.progress) && {
                dispelProgress: {
                    targetId: raw.dispelProgress.targetId,
                    castId: raw.dispelProgress.castId,
                    progress: raw.dispelProgress.progress,
                },
            }),
        ...(finite(raw.dispelRound) && { dispelRound: raw.dispelRound }),
    };
};

const readMovement = (
    raw: Record<string, unknown>
): Partial<WfrpParticipantState> => {
    const engagedWith = numberMap(raw.engagedWith);

    return {
        ...(finite(raw.entangledStrength) && {
            entangledStrength: raw.entangledStrength,
        }),
        ...((raw.moveMode === 'run' ||
            raw.moveMode === 'sprint' ||
            raw.moveMode === 'charge' ||
            raw.moveMode === 'flee') && { moveMode: raw.moveMode }),
        ...(isRecord(raw.aim) &&
            typeof raw.aim.targetId === 'string' && {
                aim: { targetId: raw.aim.targetId },
            }),
        ...(finite(raw.actLastRound) && { actLastRound: raw.actLastRound }),
        ...(isRecord(raw.defensive) &&
            typeof raw.defensive.skill === 'string' && {
                defensive: { skill: raw.defensive.skill },
            }),
        ...(engagedWith && { engagedWith }),
        ...(isRecord(raw.grapple) &&
            typeof raw.grapple.with === 'string' &&
            typeof raw.grapple.holder === 'boolean' && {
                grapple: {
                    with: raw.grapple.with,
                    holder: raw.grapple.holder,
                },
            }),
    };
};

const readOutcome = (
    raw: Record<string, unknown>
): Partial<WfrpParticipantState> => {
    const weaponWear = numberMap(raw.weaponWear);

    const tested = isRecord(raw.psychologyTested)
        ? Object.fromEntries(
              Object.entries(raw.psychologyTested).filter(([, v]) => finite(v))
          )
        : undefined;

    const fear = isRecord(raw.fear)
        ? Object.fromEntries(
              Object.entries(raw.fear).flatMap(([id, e]) =>
                  isRecord(e) &&
                  finite(e.rating) &&
                  finite(e.sl) &&
                  finite(e.round)
                      ? [
                            [
                                id,
                                {
                                    rating: e.rating,
                                    sl: e.sl,
                                    round: e.round,
                                },
                            ],
                        ]
                      : []
              )
          )
        : undefined;

    const compelled = isRecord(raw.compelled)
        ? Object.fromEntries(
              Object.entries(raw.compelled).flatMap(([k, e]) =>
                  isRecord(e) && typeof e.group === 'string' && finite(e.round)
                      ? [
                            [
                                k,
                                {
                                    group: e.group,
                                    round: e.round,
                                    ...(e.kind === 'animosity' && {
                                        kind: 'animosity' as const,
                                    }),
                                },
                            ],
                        ]
                      : []
              )
          )
        : undefined;

    return {
        ...(finite(raw.fireWounds) && { fireWounds: raw.fireWounds }),
        ...(isRecord(raw.breathRoll) &&
            finite(raw.breathRoll.roll) &&
            typeof raw.breathRoll.attackId === 'string' &&
            Array.isArray(raw.breathRoll.seen) && {
                breathRoll: {
                    roll: raw.breathRoll.roll,
                    attackId: raw.breathRoll.attackId,
                    seen: raw.breathRoll.seen.filter(
                        (id): id is string => typeof id === 'string'
                    ),
                },
            }),
        ...(weaponWear && { weaponWear }),
        ...(raw.actLastNext === true && { actLastNext: true as const }),
        ...(finite(raw.actLastSlot) && { actLastSlot: raw.actLastSlot }),
        ...((raw.oopsPenalty === 'next' || raw.oopsPenalty === 'now') && {
            oopsPenalty: raw.oopsPenalty,
        }),
        ...(isRecord(raw.mounted) &&
            typeof raw.mounted.mountId === 'string' && {
                mounted: {
                    mountId: raw.mounted.mountId,
                    ...(finite(raw.mounted.sb) && { sb: raw.mounted.sb }),
                },
            }),
        ...(finite(raw.critWounds) && { critWounds: raw.critWounds }),
        ...(finite(raw.dyingRounds) && { dyingRounds: raw.dyingRounds }),
        ...(finite(raw.sin) && { sin: raw.sin }),
        ...(raw.malignant === true && { malignant: true as const }),
        ...(Array.isArray(raw.conditionTests) && {
            conditionTests: raw.conditionTests.filter(
                (k): k is string => typeof k === 'string'
            ),
        }),
        ...(typeof raw.hatredKill === 'string' && {
            hatredKill: raw.hatredKill,
        }),
        ...(typeof raw.fearTestBy === 'string' && {
            fearTestBy: raw.fearTestBy,
        }),
        ...(isRecord(raw.guardUsed) && {
            guardUsed: Object.fromEntries(
                Object.entries(raw.guardUsed)
                    .filter(([, v]) => v === true)
                    .map(([k]) => [k, true as const])
            ),
        }),
        ...(raw.frenzy === true && { frenzy: true as const }),
        ...(finite(raw.frenzyTried) && { frenzyTried: raw.frenzyTried }),
        ...(fear && Object.keys(fear).length > 0 && { fear }),
        ...(compelled && Object.keys(compelled).length > 0 && { compelled }),
        ...(tested && {
            psychologyTested: tested as Record<string, number>,
        }),
    };
};

export const PARTICIPANT_STATE = defineSlot<WfrpParticipantState>(
    'wfrp',
    (raw) =>
        isRecord(raw)
            ? {
                  ...readFlags(raw),
                  ...readCast(raw),
                  ...readMovement(raw),
                  ...readOutcome(raw),
                  ...readSpellState(raw),
              }
            : undefined
);
