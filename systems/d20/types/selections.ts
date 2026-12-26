import type { AbilityKey } from '@/lib/constants/abilities';
import type { AbilityGroup } from '@/types/abilities';
import type { HeroSelections } from '@/types/characters/hero-picks';
import type { LogLine, TextRef } from '@/types/text';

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

export interface ChoiceSelections extends HeroSelections {
    groups: AbilityGroup[];
    spells: Array<{ spellId: string; label: LogLine; source: TextRef }>;
    spellGrants: SelectedSpellGrant[];
}
