export interface DraftSectionAvailability {
    choices: boolean;
    skills: boolean;
}

export interface DraftSectionContext {
    refsReady: boolean;
    raceChoices: number;
    classMode: boolean;
    classPicked: boolean;
    hasSkills: boolean;
}

export function draftSectionAvailability(c: DraftSectionContext): DraftSectionAvailability {
    const withClass = c.classMode && c.classPicked;

    return {
        choices: c.refsReady && (c.raceChoices > 0 || withClass),
        skills: c.refsReady && withClass && c.hasSkills,
    };
}
