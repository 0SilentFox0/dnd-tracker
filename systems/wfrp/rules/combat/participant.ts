import { withCharMods } from '../characteristics/char-stats';
import { bonus, value } from '../characteristics/derive';
import { foldCharacteristics } from '../characteristics/fold';
import {
    type Characteristics,
    readCharacteristics,
} from '../characteristics/keys';
import { editionOf } from '../edition/read';
import type { ArmourMark } from '../equipment/armour';
import { applyBurden, asBurdenTier } from '../equipment/burden';
import { burdenedMove, type BurdenTier } from '../equipment/encumbrance';
import { mergeParts, wfrpExt } from '../extensions';
import { PARTICIPANT_SLOT } from '../slots';
import type { HitLocation } from './constants';
import { LOCATIONS } from './constants';

import { type Ruleset } from '@/lib/utils/battle/kit';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BurdenLoad } from '@/lib/utils/rules/systems/types';
import type { TraitSize } from '@/systems/wfrp/rules/traits/kinds';
import type { BattleParticipant } from '@/types/battle';

export interface WfrpParticipantStats {
    sb: number;
    tb: number;
    ag: number;
    ap: Record<HitLocation, number>;
    flexible?: true;
    castAp?: number;
    /** canon5e: best armour-only AP over all locations */
    castApAll?: number;
    size?: TraitSize;
    ward?: number;
    burden?: Exclude<BurdenTier, 0>;
    /** Load that spent consumables lighten, with the unburdened Agility to re-apply the penalty from */
    load?: BurdenLoad & { ag: { base: number; advances: number } };
    /** Shield rating (AP) carried; canon gear grants +1 SL on Dodge and Melee defence (p306) */
    shield?: number;
    /** SL lost per skill from worn armour (p299) */
    testPenalty?: Record<string, number>;
    /** AP worn off by Hack hits per location, canon gear only (p304) */
    armourDamage?: Partial<Record<HitLocation, number>>;
    /** AP of metal armour (mail, plate) per location; Electricity breath ignores it (p358) */
    metalAp?: Record<HitLocation, number>;
    /** AP of the armour pieces with a book mark per location (canon gear, p306) */
    marks?: Partial<Record<ArmourMark, Record<HitLocation, number>>>;
    /** Diseases on the sheet at battle start; caps how many a cure can queue */
    diseases?: number;
}

const NO_ARMOR = Object.fromEntries(LOCATIONS.map((l) => [l, 0])) as Record<
    HitLocation,
    number
>;

export interface WfrpGear {
    ap: Record<HitLocation, number>;
    flexible?: boolean;
    armourOnly?: Record<HitLocation, number>;
    metalAp?: Record<HitLocation, number>;
    marks?: Partial<Record<ArmourMark, Record<HitLocation, number>>>;
    burden?: number;
    load?: BurdenLoad;
    shield?: number;
    testPenalty?: Record<string, number>;
}

function castApOf(
    gear?: WfrpGear,
    canon = false
): {
    castAp?: number;
    castApAll?: number;
} {
    if (!gear?.armourOnly) return {};

    const armour = Math.max(gear.armourOnly.head, gear.armourOnly.body);

    const all = Math.max(...Object.values(gear.armourOnly));

    return {
        ...(armour !== Math.max(gear.ap.head, gear.ap.body) && {
            castAp: armour,
        }),
        ...(canon &&
            all !== Math.max(...Object.values(gear.ap)) && {
                castApAll: all,
            }),
    };
}

// The XP ledger is private and unused in battle; the groups leave only what they fold in or add to the stats.
export function wfrpAbilitiesOf(
    characteristics: Characteristics,
    gear?: WfrpGear,
    rules?: Ruleset
): { system: SystemSlot } {
    const folded = foldCharacteristics(characteristics, rules);

    const tier = asBurdenTier(gear?.burden);

    const rest = applyBurden(folded, tier);

    return {
        system: PARTICIPANT_SLOT.write({
            characteristics: { ...rest, ledger: [] },
            stats: {
                sb: bonus(rest, 's'),
                ag: value(rest, 'ag'),
                tb: bonus(rest, 't'),
                ap: { ...(gear?.ap ?? NO_ARMOR) },
                ...(gear?.flexible && { flexible: true as const }),
                ...(gear?.metalAp && { metalAp: { ...gear.metalAp } }),
                ...(gear?.marks && { marks: gear.marks }),
                ...castApOf(gear, editionOf(rules).magicModel === 'canon5e'),
                ...mergeParts(
                    wfrpExt(rules).participantStats,
                    characteristics
                ),
                ...(tier !== 0 && { burden: tier }),
                ...(gear?.load && {
                    load: {
                        ...gear.load,
                        ag: {
                            base: folded.base.ag,
                            advances: folded.advances.ag,
                        },
                    },
                }),
                ...(gear?.shield && { shield: gear.shield }),
                ...(gear?.testPenalty && {
                    testPenalty: { ...gear.testPenalty },
                }),
            },
        }),
    };
}

export const wfrpParticipantFields = (
    row: { characteristics?: unknown },
    gear?: WfrpGear,
    rules?: Ruleset
): SystemSlot => wfrpAbilitiesOf(readCharacteristics(row), gear, rules).system;

export const participantStats = (
    p: BattleParticipant
): WfrpParticipantStats | undefined =>
    PARTICIPANT_SLOT.read(p.abilities.system)?.stats;

/** SL lost on tests of the skill from worn armour (p306), 0 or negative */
export const armourPenaltyFor = (p: BattleParticipant, skill: string): number =>
    participantStats(p)?.testPenalty?.[skill] ?? 0;

export const apAt = (
    stats: WfrpParticipantStats | undefined,
    location: HitLocation
): number =>
    Math.max(
        0,
        (stats?.ap[location] ?? 0) - (stats?.armourDamage?.[location] ?? 0)
    );

export const nonMetalApAt = (
    stats: WfrpParticipantStats | undefined,
    location: HitLocation
): number =>
    Math.max(0, apAt(stats, location) - (stats?.metalAp?.[location] ?? 0));

/** AP of the armour pieces carrying a book mark at the location, less any worn off */
export const markedApAt = (
    stats: WfrpParticipantStats | undefined,
    mark: ArmourMark,
    location: HitLocation
): number =>
    Math.min(apAt(stats, location), stats?.marks?.[mark]?.[location] ?? 0);

export function withArmourWear(
    p: BattleParticipant,
    location: HitLocation,
    amount: number
): BattleParticipant {
    const slot = PARTICIPANT_SLOT.read(p.abilities.system);

    if (!slot || amount <= 0) return p;

    const worn = slot.stats.armourDamage ?? {};

    return {
        ...p,
        abilities: {
            ...p.abilities,
            system: PARTICIPANT_SLOT.write(
                {
                    ...slot,
                    stats: {
                        ...slot.stats,
                        armourDamage: {
                            ...worn,
                            [location]: (worn[location] ?? 0) + amount,
                        },
                    },
                },
                p.abilities.system
            ),
        },
    };
}

/** Unmodified characteristics; formula variables read these so evaluating a modifier never re-enters the fold */
export const rawParticipantChars = (p: BattleParticipant): Characteristics =>
    readCharacteristics({
        characteristics: PARTICIPANT_SLOT.read(p.abilities.system)
            ?.characteristics,
    });

export const participantChars = (
    p: BattleParticipant,
    ps: BattleParticipant[] = [p]
): Characteristics =>
    withCharMods(rawParticipantChars(p), ps, p.basicInfo?.id);

export function wfrpBaseStats(
    row: { characteristics?: unknown },
    gear?: WfrpGear,
    rules?: Ruleset
): {
    initiative: number;
    speed: number;
} {
    const c = foldCharacteristics(readCharacteristics(row), rules);

    const move = burdenedMove(c.move, asBurdenTier(gear?.burden));

    return { initiative: value(c, 'i'), speed: move * 2 * 3 };
}
