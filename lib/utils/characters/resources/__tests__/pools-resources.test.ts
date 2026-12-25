import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    applyBattleResult,
    applyCharacterResources,
} from '@/lib/utils/characters/resources/battle';
import { applyRest } from '@/lib/utils/characters/resources/rest';
import { buildRestBlock } from '@/lib/utils/characters/sheet/rest-block';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

const FOCUS = 'pool:monk:focus-points';

const SORC = 'pool:sorc:sorcery-points';

const MAGIC_INITIATE = 'pool:grant:feat%3Af-mi:cantrips:sp-guidance';

const rules = parseRules({
    system: { key: 'dnd5e' },
    classes: { enabled: true },
    outOfCombat: { persistResources: true },
});

function hero(usage: Record<string, number> = {}): BattleParticipant {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            pools: {
                [FOCUS]: { label: 'Focus Points', max: 5, rest: 'short' },
                [SORC]: { label: 'Sorcery Points', max: 4, rest: 'long' },
                [MAGIC_INITIATE]: {
                    label: 'Magic Initiate',
                    max: 1,
                    rest: 'long',
                },
            },
            abilityUsage: Object.fromEntries(
                Object.entries(usage).map(([k, battle]) => [
                    k,
                    { battle, round: 0, turn: 0 },
                ])
            ),
        },
    };
}

describe('pools between battles', () => {
    it('battle result stores spent pools with their rest kind', () => {
        expect(
            applyBattleResult(
                {},
                hero({ [FOCUS]: 1, [SORC]: 2, [MAGIC_INITIATE]: 1 }),
                rules
            ).charges
        ).toEqual({
            [FOCUS]: { used: 1, rest: 'short' },
            [SORC]: { used: 2, rest: 'long' },
            [MAGIC_INITIATE]: { used: 1, rest: 'long' },
        });
    });

    it('battle start restores spent pools', () => {
        const p = applyCharacterResources(
            hero(),
            {
                resources: {
                    charges: {
                        [FOCUS]: { used: 2, rest: 'short' },
                        [MAGIC_INITIATE]: { used: 1, rest: 'long' },
                    },
                },
                inspiration: null,
            },
            rules
        );

        expect(p.battleData.abilityUsage?.[FOCUS]).toEqual({
            battle: 2,
            round: 0,
            turn: 0,
        });
        expect(p.battleData.abilityUsage?.[MAGIC_INITIATE]).toEqual({
            battle: 1,
            round: 0,
            turn: 0,
        });
    });

    it('short rest refills short pools only; long rest refills all', () => {
        const r = {
            charges: {
                [FOCUS]: { used: 1, rest: 'short' as const },
                [SORC]: { used: 2, rest: 'long' as const },
                [MAGIC_INITIATE]: { used: 1, rest: 'long' as const },
            },
        };

        expect(
            applyRest('short', r, {
                    rest: ruleSystemOf(DEFAULT_RULES).rest,
                    rules: DEFAULT_RULES,
                    classes: [],
                }).charges
        ).toEqual({
            [SORC]: { used: 2, rest: 'long' },
            [MAGIC_INITIATE]: { used: 1, rest: 'long' },
        });
        expect(
            applyRest('long', r, {
                    rest: ruleSystemOf(DEFAULT_RULES).rest,
                    rules: DEFAULT_RULES,
                    classes: [],
                }).charges
        ).toBeUndefined();
    });

    it('a long pool with regain keeps its regain in the battle result and gives it back on a short rest', () => {
        const CD = 'pool:cleric:channel-divinity-uses';

        const p = hero({ [CD]: 3 });

        const withCd = {
            ...p,
            battleData: {
                ...p.battleData,
                pools: {
                    ...p.battleData.pools,
                    [CD]: {
                        label: 'Channel Divinity',
                        max: 3,
                        rest: 'long' as const,
                        regain: 1,
                    },
                },
            },
        };

        const stored = applyBattleResult({}, withCd, rules).charges;

        expect(stored?.[CD]).toEqual({ used: 3, rest: 'long', regain: 1 });

        expect(
            applyRest(
                'short',
                { charges: stored },
                {
                    rest: ruleSystemOf(DEFAULT_RULES).rest,
                    rules: DEFAULT_RULES,
                    classes: [],
                }
            ).charges?.[CD]
        ).toEqual({ used: 2, rest: 'long', regain: 1 });
    });

    it('sheet rest block lists pools as charges', () => {
        const block = buildRestBlock({
            participant: hero({ [FOCUS]: 1 }),
            character: { level: 5 },
            rules,
            maxLevel: 20,
        });

        expect(block?.charges).toEqual([
            {
                key: FOCUS,
                name: 'Focus Points',
                uses: 5,
                used: 1,
                rest: 'short',
            },
            {
                key: SORC,
                name: 'Sorcery Points',
                uses: 4,
                used: 0,
                rest: 'long',
            },
            {
                key: MAGIC_INITIATE,
                name: 'Magic Initiate',
                uses: 1,
                used: 0,
                rest: 'long',
            },
        ]);
    });
});
