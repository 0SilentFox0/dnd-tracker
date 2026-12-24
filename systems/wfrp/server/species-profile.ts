import type { SpeciesProfile } from '@/systems/wfrp/rules/species/profile';
import { SpeciesProfileSchema } from '@/systems/wfrp/rules/species/schema';

export type ProfileRefIds = { careers: string[]; feats: string[] };

export const profileRefIds = (
    p: Pick<
        SpeciesProfile,
        'careerTable' | 'talents' | 'randomTalents' | 'talentChoices'
    >
): ProfileRefIds => ({
    careers: p.careerTable.map((r) => r.careerId),
    feats: [
        ...p.talents,
        ...(p.talentChoices ?? []).flat(),
        ...p.randomTalents.map((r) => r.featId),
    ],
});

export function parseSpeciesProfile(raw: unknown): SpeciesProfile | null {
    const parsed = SpeciesProfileSchema.safeParse(raw);

    return parsed.success ? (parsed.data as SpeciesProfile) : null;
}
