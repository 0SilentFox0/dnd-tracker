import type { Prisma } from '@prisma/client';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { CharacterSystemColumn } from '@/lib/constants/stat-columns';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    CharacterResources,
    CharacterSheet,
    SheetAttack,
    SheetRest,
} from '@/types/characters';
import type { ResolvedClassEntry } from '@/types/classes';

export type LevelResetColumns = Prisma.CharacterUncheckedUpdateInput;

export type LevelResetPart = (change: {
    from: number;
    to: number;
}) => LevelResetColumns;

export interface StatColumnsPart {
    /** Columns this layer reads and writes; input for columns no layer owns is dropped */
    owns: readonly CharacterSystemColumn[];
}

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
    classes?: ResolvedClassEntry[] | null;
    choices?: {
        skills: ReadonlySet<string>;
        expertise: ReadonlySet<string>;
        tools?: readonly string[];
    };
}

/** What a system adds to the sheet; a part it does not give is absent, not empty */
export type SheetBlockPart = Partial<
    Pick<
        CharacterSheet,
        | 'abilities'
        | 'primaryAbility'
        | 'proficiency'
        | 'armorClass'
        | 'morale'
        | 'proficiencies'
        | 'bestToHit'
        | 'saves'
        | 'skills'
        | 'passives'
        | 'magic'
        | 'hitDice'
    >
>;

export type SheetBlock = (ctx: SheetBlockCtx) => SheetBlockPart;

export interface SheetRestCtx {
    participant: BattleParticipant;
    classes: ResolvedClassEntry[];
    /** Empty while the campaign does not keep resources between battles */
    resources: CharacterResources;
    persist: boolean;
}

export type SheetRestPart = Partial<
    Pick<SheetRest, 'exhaustion' | 'hitDice' | 'arcaneRecovery'>
>;

export interface ActionDetailsView {
    hideNumbers: boolean;
    hideActor: boolean;
}
