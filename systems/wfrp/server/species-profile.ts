import type { SpeciesProfile } from '@/systems/wfrp/rules/species/profile';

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
