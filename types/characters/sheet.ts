import type { CharacterGoal } from './state';
import type { CharacterToken } from './tokens';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { AttackType } from '@/lib/constants/battle';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';
import type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';
import type { CastLayer } from '@/types/battle/cast-layer';
import type { ScaleState } from '@/types/battle/scales';
import type { StoryChapter } from '@/types/campaign/scenario';
import type { SheetChoices } from '@/types/characters/hero-picks';
import type { HeroRole } from '@/types/characters/roster';
import type { BookSpell } from '@/types/content/spells';
import type { TextRef } from '@/types/text';

export type ShownInitiative = Pick<
    CharacterSheet,
    'initiative' | 'initiativeRolled'
>;

export type SheetLineSource =
    | 'base'
    | 'ability'
    | 'proficiency'
    | 'weapon'
    | 'level'
    | 'dice'
    | 'skill'
    | 'race'
    | 'artifact'
    | ModuleVocabId<'abilitySources'>
    | 'unit'
    | 'character'
    | 'effect'
    | 'mechanic'
    | 'action'
    | 'multiplier';

export interface SheetLine {
    label: string;
    params?: TextRef['params'];
    suffix?: string;
    value: string;
    source?: SheetLineSource;
}

export interface SheetTotal {
    total: number;
    lines: SheetLine[];
}

export interface SheetAbility {
    key: AbilityKey;
    score: number;
    mod: number;
    isPrimary: boolean;
    lines: SheetLine[];
}

export interface SheetAttack {
    id: string;
    name: string;
    kind: AttackType;
    toHit: SheetTotal;
    avgDamage: SheetTotal;
}

export interface SheetCheck {
    key: string;
    label: string;
    ability: AbilityKey;
    bonus: number;
    proficient: boolean;
    expertise?: true;
    half?: true;
}

export interface SheetArtifact {
    id: string;
    name: string;
    icon: string | null;
    slot: string;
    rarity: string | null;
    description: string | null;
    effects: AbilityFlowSummary[];
    attunement?: 'attuned' | 'required';
    carried?: true;
    systemStats?: unknown;
}

export interface SetProgress {
    setId: string;
    name: string;
    have: number;
    total: number;
    complete: boolean;
    effects: AbilityFlowSummary[];
}

export interface SheetCastOption {
    key: string;
    label: string;
    /** Paid with health */
    health?: true;
}

/** How the campaign makes the hero pay for spells; texts come translated from the server */
export interface SheetMagicLayer {
    pay: CastLayer['pay'];
    castTitle: string;
    pool?: {
        key: string;
        name: string;
        color: string;
        view: 'bar' | 'pips';
        current: number;
        max: number;
        /** Starts every battle anew, so there is nothing to edit */
        fixed?: true;
    };
    copies?: {
        key: string;
        spellId: string;
        name: string;
        level: number;
        total: number;
        left: number;
    }[];
    uses?: { spellId: string; name: string; left: number; uses: number }[];
    /** Places for copies by copy level */
    capacity?: Record<string, number>;
    /** A copy may sit above the level of its spell */
    raise?: true;
    casts?: Record<string, { options: SheetCastOption[]; reason?: string }>;
    /** Price of a spell by id, where the price follows the spell's own weight */
    prices?: Record<string, string>;
}

export interface CharacterSheet {
    /** The campaign scales of the hero by id; a player never gets the DM's ones */
    scales?: Record<string, ScaleState>;
    system: string;
    systemSlot?: SystemSlot;
    viewer: { isDM: boolean; isOwner: boolean };
    review: { pending: boolean; note: string | null };
    maxLevel?: number;
    identity: {
        id: string;
        name: string;
        avatar: string | null;
        level?: number;
        className?: string;
        subclass?: string | null;
        race: string;
        subrace?: string | null;
        raceIcon: string | null;
        raceColor: string | null;
        classIcon?: string | null;
        role?: HeroRole;
        alignment?: string | null;
    };
    abilities?: SheetAbility[];
    primaryAbility?: AbilityKey | null;
    proficiency?: number;
    hp: SheetTotal;
    armorClass?: SheetTotal;
    initiative: number;
    /** `initiative` is what the battle adds to its die, not a fixed place in the order */
    initiativeRolled?: true;
    speed: number;
    targets: { min: number; max: number; rangedMax?: number };
    immunities: string[];
    languages: string[];
    proficiencies?: string[];
    attacks: SheetAttack[];
    bestToHit?: number | null;
    saves?: SheetCheck[];
    skills?: SheetCheck[];
    passives?: { perception: number; investigation: number; insight: number };
    magic?: { ability: AbilityKey; saveDC: number; attackBonus: number } | null;
    hitDice?: string | null;
    classTable?: string[];
    pact?: { level: number; max: number; current: number } | null;
    slots?: { level: number; count: number; current: number }[];
    rest: SheetRest | null;
    magicLayer?: SheetMagicLayer;
    spells: BookSpell[];
    items: {
        grid: Record<string, SheetArtifact | null>;
        artifacts: SheetArtifact[];
        sets: SetProgress[];
        attunement?: { used: number; limit: number };
    };
    personalSkill?: {
        id: string;
        name: string;
        icon: string | null;
        description: string | null;
    } | null;
    story: {
        biography: string | null;
        notes: string | null;
        goals: CharacterGoal[];
        tokens: CharacterToken[];
        chapters: StoryChapter[];
    };
    /** Absent when nothing in the composition spends points */
    progression?: {
        freePoints: number;
        level: number;
        seenLevel: number | null;
    };
    choices?: SheetChoices;
    /** Omitted when there are none (egress). */
    sheetEffects?: SheetEffectEntry[];
}

export interface SheetRest {
    persist: boolean;
    hp: { current: number; max: number; temp: number } | null;
    dead: boolean;
    exhaustion?: number;
    shortRestOpen?: boolean;
    hitDice?: {
        classId: string;
        name: string;
        die: number;
        total: number;
        spent: number;
    }[];
    charges: {
        key: string;
        name: string;
        uses: number;
        used: number;
        rest: 'short' | 'long' | null;
    }[];
    arcaneRecovery?: {
        budget: number;
        maxSlotLevel: number;
        used: boolean;
        slots: { level: number; spent: number }[];
    } | null;
    inspiration?: boolean | null;
    xp: { value: number; next: number | null; levelUp: boolean } | null;
}

export type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
