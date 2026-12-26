// @vitest-environment happy-dom
import { useEffect, useState } from 'react';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QuizChoiceBoard } from '../QuizChoiceBoard';

import {
    empty,
    magicInitiate,
    refs,
    rogue,
    scores,
    spells,
} from '@/systems/d20/__tests__/rules/choices/fixtures';
import { useQuizBoard } from '@/systems/d20/hooks/hero';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { Choice, FeatData } from '@/systems/d20/types/choices';
import type { Picks } from '@/types/characters/picks';

const { useSpellsByIds } = vi.hoisted(() => ({ useSpellsByIds: vi.fn() }));

vi.mock('@/lib/hooks/systems-kit', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useSpellsByIds,
}));

const refetch = vi.fn();

const text = (id: string) => ({
    id,
    name: spells.find((s) => s.id === id)!.name,
    level: 0,
    description: `Evocation · Casting Time: Action · Range: 120 feet · Components: V, S · Duration: Instant · Classes: Wizard\n\nLead of ${id}. The rest of ${id}.`,
    dice: 1,
    dieSides: 10,
    cost: 'action',
    targeting: { kind: 'enemy', range: 120 },
    spellEffects: [
        {
            kind: 'dealDamage',
            amount: { spellRoll: 100 },
            damageType: 'fire',
        },
    ],
});

beforeEach(() => {
    useSpellsByIds.mockImplementation((_c: string, ids: string[]) => ({
        data: ids.map(text),
        isLoading: false,
        isError: false,
        refetch,
    }));
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const choice = (extra: Partial<Choice>): Choice => ({
    id: 'c',
    label: 'Pick',
    level: 1,
    count: 1,
    kind: 'option',
    ...extra,
});

const seen = vi.fn<(state: ChoicesState) => void>();

const picks = (): Picks =>
    seen.mock.lastCall?.[0].classes[0].choices ?? {};

function Board({
    choices,
    feats = [],
}: {
    choices: Choice[];
    feats?: FeatData[];
}) {
    const [state, set] = useState<ChoicesState>({
        ...empty,
        classes: [{ classId: 'hero', level: 1 }],
    });

    useEffect(() => seen(state), [state]);

    const board = useQuizBoard({
        refs: {
            ...refs,
            ready: true,
            race: null,
            classesById: {
                hero: {
                    ...rogue,
                    id: 'hero',
                    subclasses: [],
                    features: [{ ...rogue.features[0], choices }],
                },
            },
            feats,
            featsById: Object.fromEntries(feats.map((f) => [f.id, f])),
            spells,
        },
        state: { data: state, set },
        hero: {
            level: 1,
            scores,
            skills: { stealth: 1 },
            classMode: true,
        },
    });

    return <QuizChoiceBoard campaignId="c1" board={board} />;
}

const options = () => screen.getAllByRole('option');

const reader = () => screen.queryByRole('region', { name: /fullText/ });

describe('QuizChoiceBoard: ability points', () => {
    const raise = choice({
        kind: 'abilityScore',
        points: 3,
        count: 3,
        maxPerAbility: 2,
        max: 20,
        abilities: ['dexterity', 'wisdom'],
    });

    it('shows the new value, the modifier and what is left', () => {
        render(<Board choices={[raise]} />);

        const tile = within(screen.getAllByRole('listitem')[0]);

        const add = tile.getByRole('button', { name: /^\+1/ });

        fireEvent.click(add);
        fireEvent.click(add);

        expect(picks().c).toEqual([{ id: 'dexterity' }, { id: 'dexterity' }]);
        expect(add).toHaveAttribute('aria-disabled', 'true');

        fireEvent.click(add);
        expect(picks().c).toHaveLength(2);
        expect(tile.getByText(String(scores.dexterity))).toBeInTheDocument();
        expect(
            tile.getByText(String(scores.dexterity + 2))
        ).toBeInTheDocument();

        fireEvent.click(tile.getByRole('button', { name: /^−1/ }));
        expect(picks().c).toEqual([{ id: 'dexterity' }]);
    });
});

describe('QuizChoiceBoard: spells', () => {
    const cantrips = choice({
        kind: 'spell',
        count: 1,
        spells: { lists: ['Wizard', 'Cleric'], minLevel: 0, maxLevel: 0 },
    });

    it('describes every spell in its row and opens the full text on focus', () => {
        render(<Board choices={[cantrips]} />);

        const [first, second] = options();

        expect(first).toHaveAccessibleName('Fire Bolt');
        expect(first).toHaveAccessibleDescription(/Action.*120.*1d10/);
        expect(first).toHaveAccessibleDescription(/Lead of sp-firebolt/);
        expect(reader()).toBeNull();

        fireEvent.focus(second);
        expect(reader()).toHaveTextContent('The rest of sp-guidance');
        expect(picks().c).toBeUndefined();

        fireEvent.click(first);
        expect(reader()).toHaveTextContent('The rest of sp-firebolt');
        expect(picks().c).toEqual([{ id: 'sp-firebolt' }]);
    });

    it('opens the full text on hover, but not while a press moves the focus', () => {
        vi.useFakeTimers();
        render(<Board choices={[cantrips]} />);

        const [first, second] = options();

        fireEvent.pointerDown(second);
        fireEvent.focus(second);
        expect(reader()).toBeNull();

        fireEvent.pointerEnter(first, { pointerType: 'mouse' });
        act(() => vi.advanceTimersByTime(200));
        expect(reader()).toHaveTextContent('sp-firebolt');
        fireEvent.pointerLeave(first);
        expect(reader()).toHaveTextContent('sp-firebolt');
        vi.useRealTimers();
    });

    it('calls the dice of a healing spell healing, not damage', () => {
        useSpellsByIds.mockImplementation((_c: string, ids: string[]) => ({
            data: ids.map((id) => ({
                ...text(id),
                spellEffects: [{ kind: 'heal', amount: { spellRoll: 100 } }],
            })),
            isLoading: false,
            isError: false,
            refetch,
        }));
        render(<Board choices={[cantrips]} />);

        const [first] = options();

        expect(first).toHaveAccessibleDescription(/1d10 \S*healing/);
        expect(first).not.toHaveAccessibleDescription(/stats\.damage/);

        fireEvent.click(first);
        expect(
            within(reader()!).getByText(/board\.healing$/).nextSibling
        ).toHaveTextContent(/^1d10$/);
        expect(reader()).not.toHaveTextContent('stats.damage');
    });

    describe('on a phone, where the full text lies over the list', () => {
        const rect = (top: number, bottom: number) =>
            ({ top, bottom }) as DOMRect;

        const tapAt = (bottom: number, matches = true) => {
            const scrollBy = vi
                .spyOn(window, 'scrollBy')
                .mockImplementation(() => {});

            vi.spyOn(window, 'matchMedia').mockImplementation(
                (query) =>
                    ({
                        matches: matches && query.includes('767.98'),
                    }) as MediaQueryList
            );
            vi.spyOn(
                HTMLElement.prototype,
                'getBoundingClientRect'
            ).mockImplementation(function (this: HTMLElement) {
                return this.matches('.quiz-reader')
                    ? rect(467, 788)
                    : rect(bottom - 100, bottom);
            });
            render(<Board choices={[cantrips]} />);
            fireEvent.click(options()[1]);

            return scrollBy;
        };

        afterEach(() => void vi.restoreAllMocks());

        it('lifts a covered row above the text', () => {
            expect(tapAt(640)).toHaveBeenCalledWith(0, 640 - 467 + 8);
        });

        it('leaves a row in sight and a wide screen alone', () => {
            expect(tapAt(400)).not.toHaveBeenCalled();
            cleanup();
            expect(tapAt(640, false)).not.toHaveBeenCalled();
        });
    });

    it('keeps the names pickable when the texts do not load', () => {
        useSpellsByIds.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            refetch,
        });
        render(<Board choices={[cantrips]} />);

        fireEvent.click(
            within(screen.getByRole('alert')).getByRole('button')
        );
        expect(refetch).toHaveBeenCalled();

        fireEvent.click(options()[0]);
        expect(picks().c).toEqual([{ id: 'sp-firebolt' }]);
    });

    it('loads the texts of the open level only', () => {
        render(
            <Board
                choices={[
                    choice({
                        kind: 'spell',
                        spells: {
                            lists: ['Wizard'],
                            minLevel: 0,
                            maxLevel: 1,
                        },
                    }),
                ]}
            />
        );

        expect(useSpellsByIds).toHaveBeenLastCalledWith('c1', ['sp-firebolt']);
        fireEvent.click(screen.getByRole('button', { name: /spellLevels\.1/ }));
        expect(useSpellsByIds).toHaveBeenLastCalledWith('c1', ['sp-missile']);
    });
});

describe('QuizChoiceBoard: lists', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
        id: `o${i}`,
        name: `Option ${i}`,
        description: `Text of option ${i}`,
        abilities: [],
        ...(i === 9 && { minLevel: 5 }),
    }));

    it('is one tab stop, arrows move and Space picks', () => {
        render(<Board choices={[choice({ options: many.slice(0, 3) })]} />);

        expect(options().map((o) => o.tabIndex)).toEqual([0, -1, -1]);

        options()[0].focus();
        fireEvent.keyDown(options()[0], { key: 'ArrowUp' });
        expect(options()[2]).toHaveFocus();
        fireEvent.keyDown(options()[2], { key: 'Home' });
        expect(options()[0]).toHaveFocus();
        expect(options()[0]).toHaveAccessibleDescription('Text of option 0');
    });

    it('folds the options a hero cannot take yet and lets read them', () => {
        render(<Board choices={[choice({ options: many })]} />);

        expect(options()).toHaveLength(9);

        fireEvent.click(screen.getByRole('button', { name: /showLocked/ }));

        const last = options()[9];

        expect(last).toHaveAttribute('aria-disabled', 'true');
        fireEvent.click(last);
        expect(reader()).toHaveTextContent('Text of option 9');
        expect(picks().c).toBeUndefined();
    });

    it('does not spend a free skill on one the hero already has', () => {
        render(
            <Board
                choices={[
                    choice({
                        kind: 'skill',
                        skills: ['stealth', 'perception'],
                    }),
                ]}
            />
        );

        const [known, free] = options();

        expect(known).toHaveAttribute('aria-disabled', 'true');
        expect(known).toHaveAccessibleDescription(/board\.owned/);

        fireEvent.click(known);
        expect(picks().c).toBeUndefined();

        fireEvent.click(free);
        expect(picks().c).toEqual([{ id: 'perception' }]);
    });

    it('a long list marks known skills in one short word, the reader says it in full', () => {
        render(<Board choices={[choice({ kind: 'skill' })]} />);

        const known = options().find(
            (o) => o.getAttribute('aria-disabled') === 'true'
        )!;

        expect(options().length).toBeGreaterThan(9);
        expect(known).toHaveAccessibleDescription(/board\.ownedShort/);

        fireEvent.click(known);
        expect(reader()).toHaveTextContent(/board\.owned(?!Short)/);
    });

    it('lets take a known skill when the list has nothing else', () => {
        render(
            <Board choices={[choice({ kind: 'skill', skills: ['stealth'] })]} />
        );

        fireEvent.click(options()[0]);
        expect(picks().c).toEqual([{ id: 'stealth' }]);
    });

    it('offers expertise only in known skills and names the rest', () => {
        render(
            <Board
                choices={[
                    choice({
                        kind: 'expertise',
                        skills: ['stealth', 'perception'],
                    }),
                ]}
            />
        );

        expect(options()).toHaveLength(1);
        expect(options()[0]).toHaveAccessibleName(
            'gameTerms.dndSkills.stealth'
        );
        expect(screen.getByText(/needsProficiency/)).toBeInTheDocument();
    });
});

describe('QuizChoiceBoard: a feat that brings choices', () => {
    it('opens them as categories and links to them', () => {
        render(
            <Board
                choices={[
                    choice({ kind: 'feat', featTypes: [magicInitiate.type] }),
                ]}
                feats={[magicInitiate]}
            />
        );

        fireEvent.click(options()[0]);

        const link = within(reader()!).getByRole('button', {
            name: /Cantrips/,
        });

        fireEvent.click(link);

        const category = screen.getByRole('button', { current: true });

        expect(category).toHaveTextContent('Cantrips');
        expect(category).toHaveFocus();

        fireEvent.click(options()[0]);
        expect(picks().c).toEqual([
            {
                id: magicInitiate.id,
                picks: { cantrips: [{ id: 'sp-firebolt' }] },
            },
        ]);
    });
});
