import { describe, expect, it, vi } from 'vitest';

import stored from './fixtures/stored-systems.json';

import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import {
    composition,
    moduleChange,
    unknownIds,
} from '@/lib/utils/rules/systems/catalog';

const attempt = (run: () => unknown): unknown => {
    try {
        return run();
    } catch (e) {
        return { throws: (e as Error).message };
    }
};

describe('every stored form of rules.system', () => {
    it.each(stored)('$name', ({ system, expected }) => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        const { selection: _selection, ...pinned } = expected;

        expect({
            composition: attempt(() => composition(system)),
            unknownIds: unknownIds(system),
            parseRules: attempt(() => parseRules({ system }).system),
            initialRules: attempt(() => initialRules(system).system),
            moduleChange: attempt(() =>
                moduleChange(system, { key: system.key })
            ),
        }).toEqual(pinned);
    });
});
