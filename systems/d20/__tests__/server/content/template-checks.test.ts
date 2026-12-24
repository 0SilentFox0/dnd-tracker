import { describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SyncDb } from '@/lib/server/templates/sync/context';
import { D20_TEMPLATE } from '@/systems/d20/server/content/template-checks';

type Rows = Record<string, { table: string; row: Record<string, unknown> }>;

const dbOf = (
    characters: Record<string, unknown>[],
    backgrounds: Record<string, unknown>[] = []
) =>
    ({
        character: { findMany: vi.fn(async () => characters) },
        background: { findMany: vi.fn(async () => backgrounds) },
    }) as unknown as SyncDb;

const asi = (points: number) => ({
    id: 'asi',
    label: 'ASI',
    kind: 'abilityScore',
    level: 1,
    count: 3,
    points,
});

const library = (over: Rows = {}): Rows => ({
    bg: {
        table: 'backgrounds',
        row: { id: 'bg', choices: [asi(3)], originFeatId: 'origin' },
    },
    origin: { table: 'feats', row: { id: 'origin', choices: [asi(1)] } },
    picked: { table: 'feats', row: { id: 'picked', choices: [asi(2)] } },
    ...over,
});

const hero = {
    backgroundId: 'bg',
    backgroundChoices: { feat: [{ id: 'picked' }] },
};

const resultOf = (after: Rows, characters = [hero]) => {
    const before = library();

    return D20_TEMPLATE.resultError!.backgrounds(dbOf(characters), {
        campaignId: 'c1',
        before: (id) => before[id],
        after: (id) => after[id],
    });
};

const without = (id: string) => {
    const { [id]: _gone, ...rest } = library();

    return rest;
};

describe('what a template sync may do to picked backgrounds', () => {
    it('lets an unchanged library and a hero without a background through', async () => {
        expect(await resultOf(library())).toBeNull();
        expect(
            await resultOf({}, [{ ...hero, backgroundId: null as never }])
        ).toBeNull();
    });

    it('refuses to take away the background or a picked feat', async () => {
        expect(await resultOf(without('bg'))).toBe(
            API_ERRORS.BACKGROUND_IN_USE
        );
        expect(await resultOf(without('picked'))).toBe(API_ERRORS.FEAT_IN_USE);
    });

    it.each(['bg', 'origin', 'picked'])(
        'refuses other ability score rules in %s',
        async (id) => {
            const entry = library()[id];

            const changed = library({
                [id]: { ...entry, row: { ...entry.row, choices: [asi(4)] } },
            });

            expect(await resultOf(changed)).toBe(
                API_ERRORS.BACKGROUND_ASI_IN_USE
            );
        }
    );

    it('refuses to delete a background a hero has', async () => {
        const { backgrounds } = D20_TEMPLATE.deleteError!;

        const input = { campaignId: 'c1', id: 'bg' };

        expect(await backgrounds(dbOf([{ id: 'h' }]), input)).toBe(
            API_ERRORS.BACKGROUND_IN_USE
        );
        expect(await backgrounds(dbOf([]), input)).toBeNull();
    });

    it('refuses to delete a feat a background gives or offers', async () => {
        const { feats } = D20_TEMPLATE.deleteError!;

        const input = { campaignId: 'c1', id: 'f' };

        const refusal = (background: Record<string, unknown>) =>
            feats(dbOf([], [background]), input);

        expect(await refusal({ originFeatId: 'f', choices: [] })).toBe(
            API_ERRORS.FEAT_IN_USE
        );
        expect(
            await refusal({ originFeatId: null, choices: [{ featId: 'f' }] })
        ).toBe(API_ERRORS.FEAT_IN_USE);
        expect(await refusal({ originFeatId: 'x', choices: [] })).toBeNull();
    });
});
