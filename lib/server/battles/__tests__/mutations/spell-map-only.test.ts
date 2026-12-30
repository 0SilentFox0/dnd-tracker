import type { Prisma, Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';

const row = (spellEffects: unknown[], over: Record<string, unknown> = {}) =>
    ({
        id: 's1',
        campaignId: 'c1',
        name: 'Weatherwork',
        level: 0,
        groupId: null,
        icon: null,
        dice: 0,
        cost: 'action',
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        executionMode: 'utility',
        concentration: true,
        spellEffects,
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

const run = (spell: Spell, body: Record<string, unknown> = {}) => {
    const hero = participant(
        'hero',
        { controlledBy: 'user-1' },
        { spellcasting: { spellSlots: {}, knownSpells: ['s1'] } }
    );

    return serverSpellMutation({
        loadSpell: vi.fn(async () => spell),
        loadPool: async () => ({
            units: [],
            races: [] as unknown as Prisma.RaceGetPayload<object>[],
        }),
    })(
        (() => {
            const base = context({ participants: [hero, goblin] });

            return {
                ...base,
                meta: {
                    ...base.meta,
                    rules: {
                        ...base.meta.rules,
                        concentration: { enabled: true, dcCap: null },
                    },
                    map: { cols: 10, rows: 10, background: null, opacity: 1 },
                },
            };
        })(),
        {
            casterId: 'hero',
            spellId: 's1',
            targetIds: [],
            diceRolls: [],
            ...body,
        } as never
    );
};

const logText = (out: Awaited<ReturnType<typeof run>>) =>
    JSON.stringify(out.events);

const hasConcentration = (out: Awaited<ReturnType<typeof run>>) =>
    out.participants
        .find((p) => p.basicInfo.id === 'hero')
        ?.battleData.activeEffects.some((e) => e.concentration);

describe('map-only spells in battle', () => {
    it('a carried map effect keeps its concentration', async () => {
        const out = await run(
            row([
                { kind: 'revealFog', radiusFeet: 30, rounds: 10, at: 'caster' },
            ])
        );

        expect(hasConcentration(out)).toBe(true);
    });

    it('a weather cast does not start a concentration nothing carries', async () => {
        const out = await run(
            row([
                {
                    kind: 'chooseOne',
                    options: [
                        { kind: 'setWeather', weather: 'rain' },
                        { kind: 'setWeather', weather: 'clear' },
                    ],
                },
            ]),
            { optionIndex: 0 }
        );

        expect(out.scene?.map?.weather).toBe('rain');
        expect(hasConcentration(out)).toBeFalsy();
    });

    it('a travel spell without battle effects says out-of-battle only; with teleportSelf it does not', async () => {
        const only = await run(
            row([{ kind: 'worldTravel', companions: 1 }], {
                concentration: false,
            })
        );

        expect(logText(only)).toContain('outOfBattleOnly');

        const both = await run(
            row(
                [
                    { kind: 'teleportSelf', feet: 30 },
                    { kind: 'worldTravel', companions: 1 },
                ],
                { concentration: false }
            ),
            { aim: { x: 3, y: 3 } }
        );

        expect(logText(both)).not.toContain('outOfBattleOnly');
    });
});
