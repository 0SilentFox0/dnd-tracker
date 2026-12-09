import { type DndSkill, isDndSkill } from '@/lib/constants/skills';
import type { PickVisit } from '@/lib/utils/characters/choices/walk';

export interface SkillPicks {
    race: DndSkill[];
    class: DndSkill[];
    choice: DndSkill[];
    expertise: DndSkill[];
    raceAllowed: number;
}

const ownerOf = (path: string): 'race' | 'class' | 'choice' =>
    path.startsWith('raceChoices.')
        ? 'race'
        : path.startsWith('classes.')
          ? 'class'
          : 'choice';

export function skillPicksBySource(visits: readonly PickVisit[]): SkillPicks {
    const out: SkillPicks = {
        race: [],
        class: [],
        choice: [],
        expertise: [],
        raceAllowed: 0,
    };

    for (const v of visits) {
        if (!v.open) continue;

        const ids = v.picks.map((p) => p.id).filter(isDndSkill);

        if (v.choice.kind === 'expertise') out.expertise.push(...ids);
        else if (v.choice.kind === 'skill') {
            const owner = ownerOf(v.path);

            out[owner].push(...ids);

            if (owner === 'race') out.raceAllowed += v.target;
        }
    }

    return out;
}
