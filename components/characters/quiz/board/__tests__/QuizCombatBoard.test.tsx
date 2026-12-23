// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { QuizCombatBoard } from '../QuizCombatBoard';

import { useQuizBoard } from '@/lib/hooks/characters';
import {
    empty,
    featsById,
    refs,
    rogue,
    scores,
} from '@/lib/utils/characters/choices/__tests__/fixtures';
import type { Choice, ChoicesState, FeatData } from '@/types/choices';

vi.mock('@/lib/hooks/artifacts', () => ({
    useArtifactRefs: () => ({ data: [] }),
}));

afterEach(cleanup);

const style = (id: string): Choice => ({
    id,
    label: id,
    level: 1,
    count: 1,
    kind: 'feat',
    featTypes: ['fightingStyle'],
});

const feat = (id: string): FeatData => ({
    ...featsById['f-alert'],
    id,
    name: id,
    type: 'fightingStyle',
    repeatable: false,
    choices: [],
});

const styles = { archery: feat('archery'), defense: feat('defense') };

const view = {
    ...refs,
    ready: true,
    race: null,
    classesById: {
        fighter: {
            ...rogue,
            id: 'fighter',
            subclasses: [],
            features: [
                {
                    ...rogue.features[0],
                    choices: [style('style-1'), style('style-7')],
                },
            ],
        },
    },
    featsById: styles,
    feats: Object.values(styles),
    spells: [],
};

const state: ChoicesState = {
    ...empty,
    classes: [
        {
            classId: 'fighter',
            level: 1,
            choices: { 'style-1': [{ id: 'archery' }] },
        },
    ],
};

function Harness() {
    const board = useQuizBoard({
        refs: view,
        state: { data: state, set: vi.fn() },
        hero: { level: 1, scores, skills: {}, classMode: true },
        issues: [
            {
                path: 'classes.fighter.style-7',
                code: 'FEAT_NOT_REPEATABLE',
                message: 'refused',
            },
        ],
    });

    return <QuizCombatBoard campaignId="c1" board={board} />;
}

describe('QuizCombatBoard', () => {
    it('does not offer a style taken in another row and marks the refused one', () => {
        render(<Harness />);

        const [first, second] = screen.getAllByRole('radio', {
            name: /archery/,
        });

        expect(first).toBeEnabled();
        expect(second).toBeDisabled();
        expect(screen.getByRole('alert')).toHaveTextContent('refused');
    });
});
