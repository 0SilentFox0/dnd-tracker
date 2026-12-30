import { describe, expect, it } from 'vitest';

import { readUiLayout } from '../read';

import { HUD_PARTS } from '@/lib/constants/battle/hud';
import { uiLayoutBodySchema } from '@/lib/schemas/battle/interface';
import { arrangeParts, movePart } from '@/lib/utils/common/hud-layout/parts';

const read = (parts: unknown) =>
    readUiLayout({ v: 1, battle: { parts } })?.battle?.parts;

const save = (parts: unknown) =>
    uiLayoutBodySchema.safeParse({
        screen: 'battle',
        baseVersion: 0,
        layout: { parts },
    }).success;

describe('block parts registry', () => {
    it('keeps the stored order and puts the parts it does not name at the end', () => {
        expect(
            arrangeParts(HUD_PARTS.dm, {
                order: ['music', 'party'],
                hidden: ['battle'],
            })
        ).toEqual({
            all: ['music', 'party', 'battle', 'atmosphere', 'soundboard'],
            shown: ['music', 'party', 'atmosphere', 'soundboard'],
        });
    });

    it('moves a part to the place of another', () => {
        expect(movePart(['a', 'b', 'c'], 'a', 'c')).toEqual(['b', 'c', 'a']);
        expect(movePart(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b']);
    });
});

describe('reading stored parts', () => {
    it('drops unknown ids, repeats and unknown blocks', () => {
        expect(
            read({
                dm: { order: ['x', 'music', 'music'], hidden: ['y', 'party'] },
                dock: { hidden: ['attack'] },
            })
        ).toEqual({
            dm: {
                order: [
                    'music',
                    'battle',
                    'party',
                    'atmosphere',
                    'soundboard',
                ],
                hidden: ['party'],
            },
        });
    });

    it('repairs a list that hides everything or a fixed part', () => {
        expect(
            read({
                dm: { hidden: [...HUD_PARTS.dm.ids] },
                menu: { hidden: ['settings', 'log'] },
            })
        ).toEqual({ menu: { hidden: ['log'] } });
    });

    it('does not keep default content', () => {
        expect(
            read({ dm: { order: [...HUD_PARTS.dm.ids], hidden: [] } })
        ).toBeUndefined();
    });
});

describe('saving parts', () => {
    it('takes known parts', () => {
        expect(save({ dm: { order: ['music'], hidden: ['party'] } })).toBe(true);
    });

    it.each([
        ['an unknown block', { dock: { hidden: [] } }],
        ['an unknown part', { dm: { hidden: ['log'] } }],
        ['a repeat', { dm: { order: ['music', 'music'] } }],
        ['everything hidden', { dm: { hidden: [...HUD_PARTS.dm.ids] } }],
        ['a fixed part hidden', { menu: { hidden: ['settings'] } }],
        ['a foreign field', { dm: { shown: [] } }],
    ])('refuses %s', (_, parts) => {
        expect(save(parts)).toBe(false);
    });
});
