// @vitest-environment happy-dom
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CustomMechanicsSection } from '../sections/CustomMechanicsSection';

import '@/lib/test/install-systems';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

const stubs = vi.hoisted(() => ({ conflicts: [] as unknown[] }));

const courage = (name: string): CustomMechanic => ({
    id: 'courage',
    name,
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'courage',
        name,
        trigger: { event: 'turnStart', whose: 'own' },
        effects: [
            {
                kind: 'check',
                dice: '1d20',
                atLeast: 15,
                success: [{ kind: 'extraTurn' }],
            },
        ],
    } as unknown as CustomMechanic['ability'],
});

vi.mock('@/lib/utils/rules/mechanics/mechanic-templates', () => ({
    MECHANIC_TEMPLATES: [
        {
            id: 'courageCheck',
            // the real template reads the campaign rules for its bonus
            build: (name: string, rules: Ruleset) => {
                if (!rules.customMechanics) throw new Error('no rules');

                return courage(name);
            },
        },
        {
            id: 'blank',
            build: (name: string): CustomMechanic => ({
                id: 'blank',
                name,
                enabled: true,
                appliesTo: 'all',
                ability: {
                    id: 'blank',
                    name,
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'note', text: 'x' }],
                } as unknown as CustomMechanic['ability'],
            }),
        },
    ],
}));
vi.mock('@/lib/utils/rules/mechanics/mechanic-conflicts', () => ({
    mechanicConflicts: () => stubs.conflicts,
}));
vi.mock('@/lib/utils/rules/mechanics/mechanic-preview', () => ({
    previewMechanic: () => ({
        fired: true,
        lines: ['line-1'],
        outcome: { extraTurn: true, skipsTurn: false },
    }),
    previewOdds: () => ({
        fired: 1,
        extraTurn: 0.3,
        skipsTurn: 0,
        strikesBack: 0,
    }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: undefined }),
    useUpdateCampaignRules: () => ({}),
}));

let latest: CustomMechanic[] = [];

const record = (list: CustomMechanic[]) => {
    latest = list;
};

const client = new QueryClient();

let seeded: string[] | undefined;

function Harness({
    initial = [],
    system = 'dnd5e',
}: {
    initial?: CustomMechanic[];
    system?: string;
}) {
    const [section, setSection] = useState<Ruleset['customMechanics']>({
        list: initial,
    });

    const form = {
        campaignId: 'c',
        data: {
            ...parseRules({ system: { key: system } }),
            customMechanics: section,
        },
        set: (_key: unknown, value: unknown) => {
            const next = value as Ruleset['customMechanics'];

            record(next.list);
            seeded = next.seeded;
            setSection(next);
        },
    };

    return (
        <QueryClientProvider client={client}>
            <CustomMechanicsSection form={form as never} />
        </QueryClientProvider>
    );
}

const ns = 'rules.customMechanics';

// the editor is a lazy chunk: its first import is slow
const LAZY = { timeout: 5000 };

const add = (template: string) => {
    fireEvent.click(screen.getByRole('button', { name: `${ns}.add` }));
    fireEvent.click(
        screen.getByRole('button', {
            name: new RegExp(`${ns}.templates.${template}`),
        })
    );
};

const readyName = 'rules.readyMechanics.counterBlow.name';

// ready mechanics each have their own buttons: the counter blow comes first
const button = (key: string) =>
    screen.getAllByRole('button', { name: new RegExp(`${ns}.${key}`) })[0]!;

const switches = () =>
    screen.getAllByRole('switch', { name: new RegExp(`${ns}.enabledAria`) });

afterEach(() => {
    cleanup();
    stubs.conflicts = [];
});

describe('campaign mechanics builder', () => {
    it('adds a template to the draft under its translated name', () => {
        renderWithConfirm(<Harness />);

        add('courageCheck');

        expect(latest).toHaveLength(1);
        expect(latest[0]?.name).toBe(`${ns}.templates.courageCheck`);
    });

    it('a second copy of a template gets its own id', () => {
        renderWithConfirm(<Harness initial={[courage('A')]} />);

        add('courageCheck');

        expect(latest.map((m) => m.id)).toEqual(['courage', 'courage-2']);
        expect(latest[1]?.ability.id).toBe('courage-2');
    });

    it('switches a mechanic off', () => {
        renderWithConfirm(<Harness initial={[courage('A')]} />);

        // two ready mechanics of d20 stand before the own one
        fireEvent.click(switches()[2]!);

        expect(latest[0]?.enabled).toBe(false);
    });

    it('renames the ability with the mechanic', async () => {
        renderWithConfirm(<Harness initial={[courage('A')]} />);

        fireEvent.change(await screen.findByLabelText(`${ns}.name`, {}, LAZY), {
            target: { value: 'B' },
        });

        expect(latest[0]?.ability.name).toBe('B');
    });

    it('writes the note for players and drops the field when cleared', async () => {
        renderWithConfirm(<Harness initial={[courage('A')]} />);

        const note = await screen.findByLabelText(`${ns}.playerNote`, {}, LAZY);

        expect(note.getAttribute('maxlength')).toBe('600');

        fireEvent.change(note, { target: { value: 'Run away' } });

        expect(latest[0]?.playerNote).toBe('Run away');

        fireEvent.change(note, { target: { value: '' } });

        expect(latest[0]).not.toHaveProperty('playerNote');
    });

    it('"who rolls" writes ability.rolls and is absent without a check', async () => {
        renderWithConfirm(<Harness initial={[courage('A')]} />);

        const group = await screen.findByRole('radiogroup', {
            name: 'abilities.rolls.label',
        });

        fireEvent.click(
            within(group).getByRole('radio', { name: 'abilities.rolls.auto' })
        );

        expect(latest[0]?.ability.rolls).toBe('auto');

        add('blank');

        await screen.findByDisplayValue(`${ns}.newName`);

        expect(
            screen.queryByRole('radiogroup', { name: 'abilities.rolls.label' })
        ).toBeNull();
    });

    it('shows a conflict at the mechanic and in the list', async () => {
        stubs.conflicts = [
            { code: 'extraTurnTwice', mechanicIds: ['courage'] },
        ];

        renderWithConfirm(<Harness initial={[courage('A')]} />);

        expect(
            screen.getByRole('img', {
                name: `${ns}.conflicts.extraTurnTwice`,
            })
        ).toBeTruthy();
        expect(
            await screen.findByText(`${ns}.conflicts.extraTurnTwice`)
        ).toBeTruthy();
    });

    it('removing the selected mechanic selects its neighbour', async () => {
        renderWithConfirm(
            <Harness
                initial={[courage('A'), { ...courage('B'), id: 'second' }]}
            />
        );

        fireEvent.click(
            await screen.findByRole('button', { name: `${ns}.delete` })
        );
        fireEvent.click(
            await screen.findByRole('button', {
                name: 'common.confirm.confirm',
            })
        );

        expect(await screen.findByDisplayValue('B')).toBeTruthy();
        expect(latest.map((m) => m.name)).toEqual(['B']);
    });

    it('previews the draft after a pause and always names the difficulty limit', async () => {
        renderWithConfirm(<Harness initial={[courage('A')]} />);

        expect(
            await screen.findByText(`${ns}.preview.notInDifficulty`)
        ).toBeTruthy();
        expect(
            await screen.findByText('line-1', undefined, { timeout: 2000 })
        ).toBeTruthy();
    });

    it('says why a mechanic will not save, at it and in the list', async () => {
        const broken = courage('A');

        renderWithConfirm(
            <Harness
                initial={[
                    {
                        ...broken,
                        ability: { ...broken.ability, limits: { chance: 30 } },
                    },
                    { ...courage('B'), id: 'second' },
                ]}
            />
        );

        const marks = screen.getAllByRole('img', {
            name: 'rules.validation.mechanicField',
        });

        expect(marks).toHaveLength(1);
        expect((await screen.findByRole('alert')).textContent).toContain(
            'rules.validation.mechanicField'
        );
    });
});

describe('ready mechanics', () => {
    it('shows the counter blow switched off and stores it only when turned on', () => {
        latest = [];
        seeded = undefined;

        renderWithConfirm(<Harness system="homm" />);

        const [ready] = switches();

        expect(ready).toHaveAttribute('aria-checked', 'false');
        expect(screen.getAllByText(readyName).length).toBeGreaterThan(0);
        expect(latest).toEqual([]);

        fireEvent.click(ready!);

        expect(latest).toMatchObject([{ ready: 'counterBlow', enabled: true }]);
        expect(seeded).toEqual(['counterBlow']);

        fireEvent.click(switches()[0]!);

        expect(latest[0]?.enabled).toBe(false);
    });

    it('can be changed and restored, never deleted', async () => {
        renderWithConfirm(<Harness system="homm" />);

        fireEvent.click(button('edit'));

        const name = await screen.findByLabelText(`${ns}.name`, {}, LAZY);

        expect(name).toHaveAttribute('placeholder', readyName);
        expect(name).not.toHaveAttribute('aria-invalid');
        expect(
            screen.queryByRole('button', { name: `${ns}.delete` })
        ).toBeNull();
        expect(screen.queryByText('counterBlow')).toBeNull();
        expect(
            screen.queryByRole('button', { name: new RegExp(`${ns}.restore`) })
        ).toBeNull();

        fireEvent.change(name, { target: { value: 'Mine' } });

        expect(latest[0]?.ability.name).toBe('Mine');

        fireEvent.click(button('restore'));
        fireEvent.click(
            await screen.findByRole('button', {
                name: 'common.confirm.confirm',
            })
        );

        await waitFor(() => expect(latest[0]?.name).toBe(''));
        expect(latest[0]?.ability.name).toBe('counterBlow');
    });

    it('copies into the own ones with a new id and no origin mark', () => {
        renderWithConfirm(<Harness system="homm" />);

        fireEvent.click(button('copy'));

        expect(latest).toHaveLength(1);
        expect(latest[0]?.ready).toBeUndefined();
        expect(latest[0]?.id).not.toBe('counter-blow');
        expect(latest[0]?.name).toBe(readyName);
    });

    it('offers no ready mechanic to a base that cannot use it', () => {
        renderWithConfirm(<Harness system="wfrp" />);

        expect(screen.queryByText(readyName)).toBeNull();
    });
});
