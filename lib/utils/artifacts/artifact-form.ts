import {
    ArtifactRarity,
    ArtifactSlot,
} from '@/lib/constants/content/artifacts';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { ArmorStats } from '@/lib/utils/artifacts/armor-stats';
import { isWeaponSlot } from '@/lib/utils/artifacts/weapon-slot';
import type { WeaponStats } from '@/lib/utils/artifacts/weapon-stats';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { ItemStats } from '@/lib/utils/items/item-stats';
import type { ArtifactData } from '@/types/content/artifacts';

export interface ArtifactFormState {
    name: string;
    description: string;
    rarity: string;
    slot: string;
    icon: string;
    setId: string | null;
    abilities: Ability[];
    weapon: WeaponStats;
    armor?: ArmorStats | null;
    item?: ItemStats | null;
    systemStats?: unknown;
}

export interface ArtifactFormSubmitPayload {
    name: string;
    description: string | null | undefined;
    rarity?: string;
    slot: string;
    icon: string | null;
    setId: string | null | undefined;
    abilities: Ability[];
    weapon?: WeaponStats;
    armor?: ArmorStats | null;
    item?: ItemStats | null;
    systemStats?: unknown;
}

export const artifactFormValues = (
    artifact: ArtifactData
): ArtifactFormState => ({
    name: artifact.name,
    description: artifact.description || '',
    rarity: artifact.rarity || ArtifactRarity.COMMON,
    slot: artifact.slot,
    icon: artifact.icon || '',
    setId: artifact.setId,
    abilities: artifact.abilities,
    weapon: artifact.weapon,
    armor: artifact.armor ?? null,
    item: artifact.item ?? undefined,
    systemStats: artifact.systemStats ?? undefined,
});

const bonusOnly = (w: WeaponStats): WeaponStats => ({
    ...(w.attackBonus !== undefined && { attackBonus: w.attackBonus }),
    ...(w.damageBonus !== undefined && { damageBonus: w.damageBonus }),
});

export function buildArtifactPayload(
    s: ArtifactFormState,
    mode: 'create' | 'edit',
    stored?: ArtifactFormState
): ArtifactFormSubmitPayload {
    const property = !!s.item?.property;

    const cleared = mode === 'edit' ? null : undefined;

    return {
        name: s.name.trim(),
        description: s.description.trim() || cleared,
        // the form shows a missing rarity as common
        ...((mode === 'create' || s.rarity !== stored?.rarity) && {
            rarity: s.rarity,
        }),
        slot: s.slot,
        icon: s.icon.trim() || null,
        setId: s.setId || cleared,
        abilities: s.abilities,
        ...(isWeaponSlot(s.slot) && {
            weapon: property ? bonusOnly(s.weapon) : s.weapon,
        }),
        ...(s.slot === ArtifactSlot.ARMOR &&
            (property
                ? mode === 'edit' && { armor: null }
                : s.armor
                  ? { armor: s.armor }
                  : mode === 'edit' && { armor: null })),
        // stats of a former rule system would be refused, so unchanged ones are not resent
        ...(s.systemStats !== undefined &&
            (mode === 'edit'
                ? !jsonEqual(s.systemStats, stored?.systemStats)
                : s.systemStats !== null) && { systemStats: s.systemStats }),
        ...(s.item
            ? { item: s.item }
            : s.item === null && mode === 'edit' && { item: null }),
    };
}
