import type { AbilityKey } from '@/lib/constants/abilities';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { AbilityGroup } from '@/types/abilities';
import type { Picks } from '@/types/picks';
import type { FeatEntry } from '@/types/feats';
import type { LogLine, TextRef } from '@/types/text';

/** What `heroBuild` gives of a hero's picks: the core puts it on the sheet and into the spellbook */

export interface SpellGrantPolicy {
    sharedPool?: string;
    uses: number | 'proficiency';
    rest: 'short' | 'long';
    castLevel?: number;
    via?: 'grant' | 'slotOrGrant';
    dcAbility?: AbilityKey;
}

export interface SelectedSpellGrant {
    spellId: string;
    label: LogLine;
    sourceKey: string;
    grantPolicy: SpellGrantPolicy;
}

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

export interface ChoiceSelections {
    tools?: string[];
    background?: Omit<SheetBackground, 'open' | 'openKey'>;
    groups: AbilityGroup[];
    skills: SkillKey[];
    expertise: SkillKey[];
    spells: Array<{ spellId: string; label: LogLine; source: TextRef }>;
    spellGrants: SelectedSpellGrant[];
    slotSpells: string[];
    spellAbility: Record<string, AbilityKey>;
    feats: Array<{ key: string; feat: FeatEntry; picks: Picks; from: TextRef }>;
    options: Array<{ owner: string; label: string; names: string[] }>;
    lineage: string | null;
}
