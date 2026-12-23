export interface DraftTabAvailability {
    choices: boolean;
    skills: boolean;
}

export interface DraftTabContext {
    refsReady: boolean;
    raceChoices: number;
    classMode: boolean;
    classPicked: boolean;
    hasSkills: boolean;
}

export function draftTabAvailability(c: DraftTabContext): DraftTabAvailability {
    const withClass = c.classMode && c.classPicked;

    return {
        choices: c.refsReady && (c.raceChoices > 0 || withClass),
        skills: c.refsReady && withClass && c.hasSkills,
    };
}
