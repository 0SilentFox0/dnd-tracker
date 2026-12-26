import type { BackgroundData } from '@/systems/d20/types/backgrounds';

export interface BackgroundCatalogStats {
    backgrounds: number;
    choices: number;
    skills: number;
}

export function backgroundCatalogStats(
    backgrounds: Pick<BackgroundData, 'choices' | 'skillProficiencies'>[]
): BackgroundCatalogStats {
    const skills = new Set<string>();

    let choices = 0;

    for (const b of backgrounds) {
        choices += b.choices.length;

        for (const skill of b.skillProficiencies) skills.add(skill);
    }

    return { backgrounds: backgrounds.length, choices, skills: skills.size };
}
