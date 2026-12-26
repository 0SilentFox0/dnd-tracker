import type { AbilityKey } from '@/lib/constants/abilities';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { Picks } from '@/types/characters/picks';
import type { FeatEntry } from '@/types/content/feats';
import type { TextRef } from '@/types/text';

export interface SheetBackground {
    id: string;
    name: string;
    icon: string | null;
    equipmentText: string | null;
    picks: TextRef[];
    description: string | null;
    skills: SkillKey[];
    tools: string[];
    originFeat: { id: string; name: string } | null;
    open: number;
    /** key of the first open wizard step of the background, if any */
    openKey: string | null;
}

export interface SheetChoices {
    background?: SheetBackground;
    pending: number;
    canEdit?: boolean;
    lineage: string | null;
    feats: Array<{
        key: string;
        id: string;
        name: string;
        type: string;
        from: TextRef;
        picks: TextRef[];
    }>;
    options: Array<{ owner: string; label: string; names: string[] }>;
    spellSources: Record<string, TextRef>;
    expertise: SkillKey[];
}

/** What the core reads of a hero's picks for the sheet and the spellbook; a base may carry more */
export interface HeroSelections {
    tools?: string[];
    background?: Omit<SheetBackground, 'open' | 'openKey'>;
    skills: SkillKey[];
    expertise: SkillKey[];
    spells: Array<{ spellId: string; source: TextRef }>;
    slotSpells: string[];
    spellAbility: Record<string, AbilityKey>;
    feats: Array<{ key: string; feat: FeatEntry; picks: Picks; from: TextRef }>;
    options: Array<{ owner: string; label: string; names: string[] }>;
    lineage: string | null;
}
