import type { Ability } from '@/lib/utils/battle/kit';

export function filterArtifactsSelectableForSet<
    T extends { id: string; setId?: string | null },
>(artifacts: T[], editingSetId: string | undefined): T[] {
    return artifacts.filter((a) => !a.setId || a.setId === editingSetId);
}

interface SetSource {
    name?: string;
    description?: string | null;
    icon?: string | null;
    setBonus?: { name?: string; description?: string };
    abilities?: Ability[];
    artifactIds?: string[];
}

export const setFormFields = (initial: SetSource) => ({
    name: initial.name ?? '',
    description: initial.description ?? '',
    icon: initial.icon ?? '',
    bonusName: initial.setBonus?.name ?? '',
    bonusDescription: initial.setBonus?.description ?? '',
    abilities: initial.abilities ?? [],
});

export const buildArtifactSetPayload = (
    fields: ReturnType<typeof setFormFields>,
    artifactIds: Iterable<string>
) => ({
    name: fields.name,
    description: fields.description.trim() ? fields.description : null,
    setBonus: {
        name: fields.bonusName.trim() || undefined,
        description: fields.bonusDescription.trim() || undefined,
    },
    abilities: fields.abilities,
    artifactIds: [...artifactIds].sort(),
    icon: fields.icon.trim() ? fields.icon : null,
});

/** A stored set in the shape the editor and the server compare */
export const artifactSetEditView = (set: SetSource) => ({
    name: set.name,
    description: set.description ?? null,
    setBonus: {
        name: set.setBonus?.name,
        description: set.setBonus?.description,
    },
    abilities: set.abilities ?? [],
    artifactIds: [...(set.artifactIds ?? [])].sort(),
    icon: set.icon ?? null,
});
