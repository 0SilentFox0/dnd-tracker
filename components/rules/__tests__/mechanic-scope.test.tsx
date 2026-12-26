// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: undefined }),
    useUpdateCampaignRules: () => ({}),
}));

vi.mock('@/lib/hooks/spells', async (orig) => ({
    ...(await orig<object>()),
    useSpellGroups: () => ({ data: [] }),
}));

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        options = [],
        groups = [],
    }: {
        options?: { value: string }[];
        groups?: { options: { value: string }[] }[];
    }) => (
        <ul>
            {[...options, ...groups.flatMap((g) => g.options)].map((o, i) => (
                <li key={i} data-testid={o.value} />
            ))}
        </ul>
    ),
}));

import { MechanicEditor } from '../mechanics/MechanicEditor';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';

const mechanic = (ability: object = {}): CustomMechanic => ({
    id: 'm',
    name: 'Courage',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'm',
        name: 'Courage',
        trigger: { event: 'turnStart' },
        limits: { perRound: 1 },
        effects: [{ kind: 'note', text: 'x' }],
        ...ability,
    } as CustomMechanic['ability'],
});

const show = (ability?: object) =>
    renderWithConfirm(
        <MechanicEditor
            campaignId="c"
            mechanic={mechanic(ability)}
            issues={[]}
            actions={{ update: vi.fn(), remove: vi.fn() } as never}
        />
    );

const offered = (id: string) => screen.queryAllByTestId(id).length > 0;

const field = (name: string) => screen.queryByLabelText(`abilities.${name}`);

afterEach(cleanup);

describe('the editor of a campaign mechanic', () => {
    it('offers no trigger a mechanic refuses', () => {
        show();

        expect(offered('turnEnd')).toBe(true);
        expect(offered('rest')).toBe(false);
        expect(offered('effectExpired')).toBe(false);
    });

    it('offers no effect a mechanic refuses', () => {
        show();

        expect(offered('heal')).toBe(true);
        expect(offered('randomOf')).toBe(false);
        expect(offered('repeatSave')).toBe(false);
    });

    it('offers no limit a mechanic refuses', () => {
        show();

        expect(field('limits.perRound')).not.toBeNull();
        expect(field('limits.chance')).toBeNull();
        expect(field('limits.uses')).toBeNull();
    });

    it('has no save section', () => {
        show();

        expect(screen.queryByText('abilities.save.title')).toBeNull();
    });
});

describe('the triggers of a mechanic with a check', () => {
    const check = {
        kind: 'check',
        dice: '1d20',
        atLeast: 10,
        success: [{ kind: 'extraTurn' }],
    };

    const unusable = ['reaction', 'lethalDamage', 'passive'];

    it.each([
        ['on top', [check]],
        [
            'inside a condition',
            [
                {
                    kind: 'when',
                    if: { type: 'hpAtMost', who: 'self', amount: 5 },
                    then: [check],
                },
            ],
        ],
    ])('are not offered when it cannot use them (%s)', (_at, effects) => {
        show({ effects });

        for (const id of unusable) expect(offered(id)).toBe(false);

        expect(offered('attack')).toBe(true);
    });

    it('are all offered without one', () => {
        show();

        for (const id of unusable) expect(offered(id)).toBe(true);
    });
});
