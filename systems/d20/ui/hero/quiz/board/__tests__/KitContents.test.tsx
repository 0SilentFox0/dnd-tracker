// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { KitContents } from '../KitParts';

import type { ChoiceOption } from '@/systems/d20/types/choices';

afterEach(cleanup);

const option = {
    id: 'a',
    name: 'A',
    kit: {
        items: [
            { artifact: 'srd_chain-mail', quantity: 1 },
            { artifact: 'srd_flail', quantity: 1 },
        ],
        gp: 4,
    },
} as ChoiceOption;

const view = (missing: string[]) =>
    render(
        <KitContents
            option={option}
            artOf={() => undefined}
            isMissing={(slug) => missing.includes(slug)}
        />
    );

describe('KitContents', () => {
    it('marks the items the campaign does not have and says so', () => {
        view(['srd_flail']);

        const row = (name: string) => screen.getByText(name).closest('li');

        expect(row('flail')?.dataset.missing).toBe('true');
        expect(row('chain mail')?.dataset.missing).toBeUndefined();
        expect(screen.getByRole('note')).toBeTruthy();
    });

    it('stays silent when every item exists', () => {
        view([]);

        expect(screen.queryByRole('note')).toBeNull();
    });
});
