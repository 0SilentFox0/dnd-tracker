import { backgroundFields } from '@/lib/utils/backgrounds/selection';
import {
    hasPicks,
    readCharacterFeats,
    readPicks,
} from '@/lib/utils/characters/choices/read';
import { isRecord } from '@/lib/utils/common/is-record';
import type { CharacterFormData, DraftInput } from '@/types/characters';
import type {
    ChoiceRace,
    ChoicesBody,
    ChoicesState,
    Picks,
} from '@/types/choices';
import type { CharacterClassEntry } from '@/types/classes';

function readEntries(raw: unknown): CharacterClassEntry[] {
    if (!Array.isArray(raw)) return [];

    return raw.flatMap((e): CharacterClassEntry[] => {
        if (
            !isRecord(e) ||
            typeof e.classId !== 'string' ||
            typeof e.level !== 'number'
        )
            return [];

        const choices = readPicks(e.choices);

        return [
            {
                classId: e.classId,
                level: e.level,
                ...(typeof e.subclassId === 'string' && {
                    subclassId: e.subclassId,
                }),
                ...(hasPicks(choices) && { choices }),
            },
        ];
    });
}

export const choicesStateOf = (row: {
    backgroundId?: unknown;
    backgroundChoices?: unknown;
    backgroundFeatPicks?: unknown;
    raceChoices?: unknown;
    feats?: unknown;
    classes?: unknown;
}): ChoicesState => ({
    ...backgroundFields(row),
    raceChoices: readPicks(row.raceChoices),
    feats: readCharacterFeats(row.feats),
    classes: readEntries(row.classes),
});

/** Whether the build of the hero has to read the feat library */
export const selectionNeedsFeats = (
    state: ChoicesState,
    classMode: boolean
): boolean =>
    !!state.backgroundId ||
    hasPicks(state.raceChoices) ||
    (classMode &&
        (state.feats.length > 0 ||
            state.classes.some((e) => hasPicks(e.choices))));

export function keepStoredPicks(
    next: CharacterClassEntry[],
    stored: unknown
): CharacterClassEntry[] {
    const byId = new Map(
        readEntries(stored).map((e) => [e.classId, e.choices])
    );

    return next.map(({ choices: _incoming, ...entry }) => {
        const kept = byId.get(entry.classId);

        return kept ? { ...entry, choices: kept } : entry;
    });
}

export const withClassPicks = (
    entries: CharacterClassEntry[],
    classChoices: Record<string, Picks>
): CharacterClassEntry[] =>
    entries.map((e) =>
        classChoices[e.classId] ? { ...e, choices: classChoices[e.classId] } : e
    );

export function withClassSubclasses(
    entries: CharacterClassEntry[],
    subclasses: Record<string, string>
): CharacterClassEntry[] | null {
    if (
        entries.some(
            (e) =>
                e.subclassId &&
                subclasses[e.classId] &&
                subclasses[e.classId] !== e.subclassId
        )
    )
        return null;

    return entries.map((e) =>
        subclasses[e.classId] && !e.subclassId
            ? { ...e, subclassId: subclasses[e.classId] }
            : e
    );
}

export function lineageName(
    race: ChoiceRace | null,
    picks: Picks
): string | null | undefined {
    const lineage = race?.choices.find((c) => c.lineage);

    if (!lineage) return undefined;

    const id = picks[lineage.id]?.[0]?.id;

    return lineage.options?.find((o) => o.id === id)?.name ?? null;
}

export const formChoicesState = (data: {
    choices?: CharacterFormData['choices'];
    basicInfo: { classes?: CharacterFormData['basicInfo']['classes'] };
}): ChoicesState => ({
    ...backgroundFields(data.choices ?? {}),
    raceChoices: data.choices?.raceChoices ?? {},
    feats: data.choices?.feats ?? [],
    classes: (data.basicInfo.classes ?? []).filter((e) => e.classId),
});

export const draftChoicesState = (
    choices: DraftInput['choices'],
    classId: string | undefined
): ChoicesState => ({
    ...backgroundFields(choices ?? {}),
    raceChoices: choices?.raceChoices ?? {},
    feats: choices?.feats ?? [],
    classes: classId
        ? [
              {
                  classId,
                  level: 1,
                  ...(choices?.classChoices && {
                      choices: choices.classChoices,
                  }),
              },
          ]
        : [],
});

export const stateDraftChoices = (
    state: ChoicesState
): NonNullable<DraftInput['choices']> => ({
    ...backgroundFields(state),
    raceChoices: state.raceChoices,
    feats: state.feats,
    ...(state.classes[0]?.choices && {
        classChoices: state.classes[0].choices,
    }),
});

export const choicesBodyOf = (state: ChoicesState): ChoicesBody => ({
    ...backgroundFields(state),
    raceChoices: state.raceChoices,
    feats: state.feats,
    classChoices: Object.fromEntries(
        state.classes.map((e) => [e.classId, e.choices ?? {}])
    ),
    ...(state.classes.some((e) => e.subclassId) && {
        classSubclasses: Object.fromEntries(
            state.classes.flatMap((e) =>
                e.subclassId ? [[e.classId, e.subclassId]] : []
            )
        ),
    }),
});

export function storedDraftChoices(
    row: {
        backgroundId?: unknown;
        backgroundChoices?: unknown;
        backgroundFeatPicks?: unknown;
        race: string;
        raceChoices?: unknown;
        feats?: unknown;
        classes?: unknown;
    },
    race: string,
    classId: string | undefined
): DraftInput['choices'] | undefined {
    const state = choicesStateOf(row);

    const entry = state.classes[0];

    const classChoices =
        entry && classId && entry.classId === classId
            ? entry.choices
            : undefined;

    const raceChoices = row.race === race ? state.raceChoices : {};

    if (
        !state.backgroundId &&
        !hasPicks(raceChoices) &&
        state.feats.length === 0 &&
        !classChoices
    )
        return undefined;

    return {
        ...backgroundFields(state),
        raceChoices,
        feats: state.feats,
        ...(classChoices && { classChoices }),
    };
}

export const withChoicesState = (
    form: CharacterFormData,
    next: ChoicesState
): CharacterFormData => ({
    ...form,
    choices: {
        ...backgroundFields(next),
        raceChoices: next.raceChoices,
        feats: next.feats,
    },
    basicInfo: { ...form.basicInfo, classes: next.classes },
});
