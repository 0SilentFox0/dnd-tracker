import { describe, expect, it } from 'vitest';

import {
    battleOperationScope,
    CORE_BATTLE_OPERATIONS,
} from '@/lib/server/battles/operations/operations';
import { systemServerUnion } from '@/lib/server/systems/registry';
import { BATTLE_RATE_LIMITS } from '@/lib/utils/api/request/rate-limit';

/** Operations that run without a limit on purpose: `name: reason`. */
const UNLIMITED: Record<string, string> = {};

const systemOperations = [
    ...new Set(
        Object.values(systemServerUnion()).flatMap((server) =>
            Object.keys(server.battle ?? {})
        )
    ),
];

const names = [...CORE_BATTLE_OPERATIONS, ...systemOperations];

describe('battle operation rate limits', () => {
    it('sees the core and the module registries', () => {
        expect(CORE_BATTLE_OPERATIONS).toContain('attack');
        expect(CORE_BATTLE_OPERATIONS).toContain('map-terrain');
        expect(systemOperations.length).toBeGreaterThan(5);
    });

    it('every operation declares a scope', () => {
        expect(
            names.filter((name) => battleOperationScope(name) === undefined)
        ).toEqual([]);
    });

    it('a null scope is on the list of deliberate exceptions, and only there', () => {
        expect(
            names.filter((name) => battleOperationScope(name) === null).sort()
        ).toEqual(Object.keys(UNLIMITED).sort());
    });

    it('every declared scope has a limit', () => {
        for (const name of names) {
            const scope = battleOperationScope(name);

            if (!scope) continue;

            expect(BATTLE_RATE_LIMITS, name).toHaveProperty(scope);
        }
    });

    it.each([
        'add-participant',
        'conditions',
        'initiative-reorder',
        'initiative-roll',
        'reveal-participant',
    ])('%s leaves a DM at least 60 clicks per 10 seconds', (name) => {
        const scope = battleOperationScope(name);

        expect(scope && BATTLE_RATE_LIMITS[scope]).toMatchObject({
            limit: 60,
            windowSeconds: 10,
        });
    });
});
