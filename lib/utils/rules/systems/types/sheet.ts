import type { Prisma } from '@prisma/client';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { CharacterSystemColumn } from '@/lib/constants/stat-columns';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { HeroClassEntry } from '@/types/characters/hero-classes';
import type {
    CharacterSheet,
    SheetAttack,
    SheetLine,
    SheetRest,
} from '@/types/characters/sheet';
import type { CharacterResources } from '@/types/characters/state';
import type { TextRef } from '@/types/text';

export type LevelResetColumns = Prisma.CharacterUncheckedUpdateInput;

export type LevelResetPart = (change: {
    from: number;
    to: number;
}) => LevelResetColumns;

export interface StatColumnsPart {
    /** Columns this layer reads and writes; input for columns no layer owns is dropped */
    owns: readonly CharacterSystemColumn[];
}

export interface StatScore {
    key: string;
    label: TextRef;
    short: TextRef;
    value: number;
    /** What the score adds to a roll; absent when the score itself is rolled against */
    mod?: number;
    /** Worth an accent beside the others */
    high: boolean;
}

/** What describes a creature or a hero on cards, beside the columns the system owns */
export interface StatProfile {
    scores: readonly StatScore[];
    /** Its measure of distance, for a base that does not own `speed` */
    move?: { label: TextRef; value: number };
}

export type StatProfileRow = { characteristics?: unknown } & Partial<
    Record<AbilityKey, number>
>;

export interface SheetBlockCtx {
    participant: BattleParticipant;
    character: Record<AbilityKey, number> & {
        savingThrows: unknown;
        skills: unknown;
        proficiencies?: unknown;
        spellcastingAbility?: string | null;
    };
    rules: Ruleset;
    attacks?: readonly SheetAttack[];
    classes?: HeroClassEntry[] | null;
    choices?: {
        skills: ReadonlySet<string>;
        expertise: ReadonlySet<string>;
        tools?: readonly string[];
    };
}

type OptionalKeys<T> = {
    [K in keyof T]-?: object extends Pick<T, K> ? K : never;
}[keyof T];

/** What a system adds to the sheet; a part it does not give is absent, not empty */
export type SheetBlockPart = Pick<CharacterSheet, OptionalKeys<CharacterSheet>>;

export type SheetBlock = (ctx: SheetBlockCtx) => SheetBlockPart;

export interface AttackPartsInput {
    participant: BattleParticipant;
    attack: BattleAttack;
    rules: Ruleset;
    /** The ability the average damage used */
    statKey: AbilityKey;
}

/** Lines of an attack that only this system has; they stand before the weapon's own */
export type AttackParts = (input: AttackPartsInput) => {
    toHit: SheetLine[];
    damage: SheetLine[];
};

export interface SheetRestCtx {
    participant: BattleParticipant;
    classes: HeroClassEntry[];
    /** Empty while the campaign does not keep resources between battles */
    resources: CharacterResources;
    persist: boolean;
}

export type SheetRestPart = Pick<SheetRest, OptionalKeys<SheetRest>>;

export interface ActionDetailsView {
    hideNumbers: boolean;
    hideActor: boolean;
}
