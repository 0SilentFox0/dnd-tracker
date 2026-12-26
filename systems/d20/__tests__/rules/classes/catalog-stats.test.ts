import { describe, expect, it } from 'vitest';

import { makeClass } from './class-fixtures';

import { classCatalogStats } from '@/systems/d20/rules/classes/reference/catalog-stats';

const feature = { level: 1, abilities: [] };

describe('classCatalogStats', () => {
    it('is all zeros for an empty list', () => {
        expect(classCatalogStats([])).toEqual({
            classes: 0,
            subclasses: 0,
            features: 0,
        });
    });

    it('counts subclasses and both class and subclass features', () => {
        const stats = classCatalogStats([
            makeClass({
                features: [feature, feature],
                subclasses: [
                    { id: 'a', name: 'A', features: [feature] },
                    { id: 'b', name: 'B', features: [] },
                ],
            }),
            makeClass({ features: [feature], subclasses: [] }),
        ]);

        expect(stats).toEqual({ classes: 2, subclasses: 2, features: 4 });
    });
});
