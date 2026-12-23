import type { Ability, ConversionIssue } from '@/lib/utils/abilities/schema';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';
import type { ArmorStats } from '@/lib/utils/artifacts/armor-stats';
import type { WeaponStats } from '@/lib/utils/artifacts/weapon-stats';
import type { ItemStats } from '@/lib/utils/items/item-stats';

export interface ArtifactListItem {
    id: string;
    name: string;
    slot: string;
    icon?: string | null;
    setId?: string | null;
    rarity?: string | null;
    description?: string | null;
    abilitySummary?: AbilityFlowSummary[];
    artifactSet?: { id: string; name: string } | null;
    itemKind?: 'property' | 'gear';
    systemStats?: unknown | null;
    [key: string]: unknown;
}

export interface ArtifactRef {
    slug: string | null;
    name: string;
    icon: string | null;
}

export interface ArtifactCardData {
    id: string;
    name: string;
    slot: string;
    rarity: string | null;
    icon: string | null;
    description: string | null;
    abilitySummary: AbilityFlowSummary[];
    artifactSet?: { name: string } | null;
    itemKind?: 'property' | 'gear';
}

export interface ItemGroupCardData {
    id: string;
    name: string;
    icon: string | null;
    description: string | null;
    setBonus: unknown;
    abilitySummary: AbilityFlowSummary[];
}

export interface ItemGroupsView {
    groups: ItemGroupCardData[];
    isLoading: boolean;
}

export type Artifact = ArtifactListItem & Record<string, unknown>;

export interface ArtifactSetOption {
    id: string;
    name: string;
}

export interface ArtifactData {
    id: string;
    name: string;
    description: string | null;
    rarity: string | null;
    slot: string;
    icon: string | null;
    setId: string | null;
    abilities: Ability[];
    abilityIssues: ConversionIssue[];
    weapon: WeaponStats;
    armor?: ArmorStats | null;
    item?: ItemStats | null;
    systemStats?: unknown | null;
}
