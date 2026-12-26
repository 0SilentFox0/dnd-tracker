import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { composeServer } from '../compose';
import type { SystemOperation, SystemServer } from '../types';

import { CompositionError } from '@/lib/utils/rules/systems/composition/compose';

const op = (): SystemOperation => ({
    operation: vi.fn() as never,
    input: z.object({}),
});

const base: SystemServer = {
    schemas: {},
    balance: {
        heroPower: vi.fn() as never,
        unitStats: (unit) => unit,
    },
    operations: { rest: op() },
    ai: {
        promptLine: 'base',
        toolNotes: { get_party: 'a' },
        heroSelect: { hp: true },
    },
};

describe('composeServer', () => {
    it('merges operations, toolNotes and heroSelect dictionaries of addons', () => {
        const added = op();

        const out = composeServer(base, [
            {
                id: 'm',
                build: () => ({
                    operations: { fly: added },
                    ai: {
                        toolNotes: { read_character: 'b' },
                        heroSelect: { mana: true },
                    },
                }),
            },
        ]);

        expect(Object.keys(out.operations ?? {})).toEqual(['rest', 'fly']);
        expect(out.operations?.fly).toBe(added);
        expect(out.ai?.toolNotes).toEqual({
            get_party: 'a',
            read_character: 'b',
        });
        expect(out.ai?.heroSelect).toEqual({ hp: true, mana: true });
    });

    it('drafts have one owner, the base or a module', () => {
        const drafts = { create: vi.fn(), update: vi.fn() } as never;

        const other = { create: vi.fn(), update: vi.fn() } as never;

        const owner = { id: 'm', build: () => ({ drafts }) };

        const second = { id: 'n', build: () => ({ drafts: other }) };

        expect(composeServer({ ...base, drafts }, []).drafts).toBe(drafts);
        expect(composeServer(base, [owner]).drafts).toBe(drafts);
        expect(() =>
            composeServer({ ...base, drafts: other }, [owner])
        ).toThrowError(CompositionError);
        expect(() => composeServer(base, [owner, second])).toThrowError(
            CompositionError
        );
    });

    it('throws on a duplicate key in an operations or toolNotes dictionary', () => {
        expect(() =>
            composeServer(base, [
                { id: 'm', build: () => ({ operations: { rest: op() } }) },
            ])
        ).toThrow(CompositionError);
        expect(() =>
            composeServer(base, [
                {
                    id: 'm',
                    build: () => ({ ai: { toolNotes: { get_party: 'x' } } }),
                },
            ])
        ).toThrow(/duplicate key "get_party" in ai.toolNotes/);
    });

    it('merges route dictionaries of addons and throws when two modules give one route key', () => {
        const route = { POST: { operation: 'rest' } };

        const out = composeServer(base, [
            {
                id: 'a',
                build: () => ({ routes: { character: { x: route } } }),
            },
            {
                id: 'b',
                build: () => ({
                    routes: { character: { y: route }, campaign: { x: route } },
                }),
            },
        ]);

        expect(Object.keys(out.routes?.character ?? {})).toEqual(['x', 'y']);
        expect(Object.keys(out.routes?.campaign ?? {})).toEqual(['x']);

        expect(() =>
            composeServer(base, [
                {
                    id: 'a',
                    build: () => ({ routes: { character: { x: route } } }),
                },
                {
                    id: 'b',
                    build: () => ({ routes: { character: { x: route } } }),
                },
            ])
        ).toThrow(/duplicate key "x" in routes.character/);
    });

    it('rejects replacing a value without a claim and hands the claimant prev', () => {
        expect(() =>
            composeServer(base, [
                { id: 'm', build: () => ({ ai: { promptLine: 'm' } }) },
            ])
        ).toThrow(/without a claim/);

        const out = composeServer(base, [
            {
                id: 'm',
                claims: ['ai.promptLine'],
                build: (prev) => ({
                    ai: { promptLine: `${prev.ai?.promptLine}+m` },
                }),
            },
        ]);

        expect(out.ai?.promptLine).toBe('base+m');
    });

    it('does not mutate the base', () => {
        composeServer(base, [
            { id: 'm', build: () => ({ operations: { fly: op() } }) },
        ]);

        expect(Object.keys(base.operations ?? {})).toEqual(['rest']);
    });
});

describe('composeServer heroProgress', () => {
    const heroPower = vi.fn(() => ({ stats: {} }) as never);

    const withBalance: SystemServer = {
        ...base,
        balance: { ...base.balance!, heroPower },
    };

    const input = {
        built: {} as never,
        rules: {} as never,
        character: { race: 'elf', row: {} },
        campaignContext: undefined,
    };

    it('feeds the first defined module progress into the base heroPower', () => {
        heroPower.mockClear();

        const progress = { extraDpr: { weapon: 1, spell: 2 } };

        const out = composeServer(withBalance, [
            { id: 'm1', build: () => ({ heroProgress: [() => undefined] }) },
            { id: 'm2', build: () => ({ heroProgress: [() => progress] }) },
        ]);

        out.balance?.heroPower(input);

        expect(heroPower).toHaveBeenCalledWith({ ...input, progress });
    });

    it('without a progress module the base balance is left untouched', () => {
        const out = composeServer(withBalance, []);

        expect(out.balance?.heroPower).toBe(heroPower);
    });
});
