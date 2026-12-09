export type DraftTabId = 'basic' | 'scores' | 'choices' | 'skills' | 'story';

export interface DraftTabAvailability {
    choices: boolean;
    skills: boolean;
}

export type DraftTabErrors = Partial<Record<DraftTabId, boolean>>;

export interface DraftErrorFlags {
    noRaces: boolean;
    raceMissing: boolean;
    classMissing: boolean;
    scoresInvalid: boolean;
    choicesIncomplete: boolean;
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

export function draftTabIds({
    choices,
    skills,
}: DraftTabAvailability): DraftTabId[] {
    const ids: DraftTabId[] = ['basic', 'scores'];

    if (choices) ids.push('choices');

    if (skills) ids.push('skills');

    ids.push('story');

    return ids;
}

export function nextDraftTab(
    ids: DraftTabId[],
    current: DraftTabId
): DraftTabId | null {
    const i = ids.indexOf(current);

    return i >= 0 && i < ids.length - 1 ? ids[i + 1] : null;
}

export function draftTabErrors(flags: DraftErrorFlags): DraftTabErrors {
    return {
        basic: flags.noRaces || flags.raceMissing || flags.classMissing,
        scores: flags.scoresInvalid,
        choices: flags.choicesIncomplete,
    };
}

export function firstErrorTab(
    ids: DraftTabId[],
    errors: DraftTabErrors
): DraftTabId | null {
    return ids.find((id) => errors[id]) ?? null;
}
