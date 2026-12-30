import { vi } from 'vitest';

import type { WfrpDraftFormState } from '../../types';

import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/constants';
import type { CareerData } from '@/systems/wfrpcareers/rules/types';

type FormOver = {
    [K in keyof WfrpDraftFormState]?: WfrpDraftFormState[K] extends (
        ...args: never[]
    ) => unknown
        ? WfrpDraftFormState[K]
        : Partial<NonNullable<WfrpDraftFormState[K]>>;
};

const base = () => ({
    quiz: { missing: [], goTo: vi.fn() },
    revealed: false,
    stepErrors: () => [],
    load: { isPending: false, error: undefined, retry: vi.fn() },
    species: {
        data: [],
        selected: undefined,
        select: vi.fn(),
        hasRolls: false,
    },
    career: {
        mode: 'rolled',
        setMode: vi.fn(),
        rolls: [],
        roll: vi.fn(),
        careerId: undefined,
        pick: vi.fn(),
        all: [],
    },
    stats: {
        mode: 'rolled',
        setMode: vi.fn(),
        rolls: [],
        roll: vi.fn(),
        arranged: [],
        swap: vi.fn(),
        points: CHARACTERISTIC_KEYS.map(() => 10),
        setPoint: vi.fn(),
        budget: 100,
        freeMax: 16,
    },
    talents: {
        fixed: [],
        count: 0,
        rolled: [],
        roll: vi.fn(),
        names: (id: string) => `T-${id}`,
        isFull: () => false,
    },
    canon: {
        step: 5,
        speciesRolled: false,
        setSpeciesRolled: vi.fn(),
        speciesSkills: {
            count: 0,
            options: [],
            languages: [],
            picked: [],
            toggle: vi.fn(),
        },
        speciesTalents: {
            groups: [],
            picked: [],
            set: vi.fn(),
            names: (id: string) => `T-${id}`,
        },
        careerSkills: { options: [], counts: {}, step: vi.fn() },
        careerTalent: { options: [], picked: undefined, set: vi.fn() },
        distribution: { keys: [], values: {}, step: vi.fn(), cap: 0 },
        fateBonus: false,
    },
    profile: undefined,
    xp: undefined,
    shown: (_key: string, final: string | number) => final,
    preview: undefined,
    reveal: {
        display: {},
        settled: new Set(),
        rolling: false,
        start: vi.fn(),
        skip: vi.fn(),
    },
    story: {
        answers: {},
        set: vi.fn(),
        roll: vi.fn(),
        rollAll: vi.fn(),
        blocks: [],
        leave: vi.fn(),
    },
    identity: {
        values: { name: '' },
        set: vi.fn(),
        quiz: { truncated: false, canReplace: false, replace: vi.fn() },
    },
    submit: {
        isPending: false,
        error: null,
        issueCodes: [],
        onCreate: vi.fn(),
    },
    dm: undefined,
});

const isSection = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null;

/** A form state with spies for actions; every given section is merged over the empty one */
export function makeForm(over: FormOver = {}): WfrpDraftFormState {
    const form: Record<string, unknown> = {
        ...base(),
        careerName: (id: string) =>
            over.career?.all?.find((c) => c.id === id)?.name ?? id,
    };

    for (const [key, patch] of Object.entries(over))
        form[key] =
            isSection(patch) && isSection(form[key])
                ? { ...form[key], ...patch }
                : patch;

    const story = form.story as WfrpDraftFormState['story'];

    form.story = {
        ...story,
        shown:
            over.story?.shown ??
            ((id: keyof typeof story.answers) => story.answers[id] ?? ''),
    };

    return form as unknown as WfrpDraftFormState;
}

export const makeCareer = (
    id: string,
    name: string,
    tier: Partial<CareerData['tiers'][number]> = {},
    careerClass: string | null = null
): CareerData => ({
    id,
    name,
    icon: null,
    class: careerClass,
    tiers: [
        {
            name: `${name}-1`,
            characteristics: [],
            skills: [],
            talents: [],
            trappings: [],
            ...tier,
        },
    ],
});
