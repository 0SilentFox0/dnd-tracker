import { describe, expect, it } from 'vitest';

import { textOf } from '@/lib/i18n/test/text';
import { enT, ukT } from '@/lib/utils/abilities/__tests__/describe-fixtures';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { Ability } from '@/lib/utils/abilities/schema';
import { flowSegments, joinSegments } from '@/lib/utils/abilities/segments';
import { summarizeAbility } from '@/lib/utils/abilities/summary';
import { effectLines } from '@/lib/utils/battle/view';
import { formulaParts, withScaleNames } from '@/lib/utils/rules/scales/label';

const COURAGE = { id: 'courage', name: '', ready: 'courage' as const };

const FEAR = { id: 'fear', name: 'Жах' };

const ability = (scale: string): Ability => ({
    id: 'a',
    name: 'A',
    trigger: { event: 'passive' },
    condition: { type: 'scaleAtLeast', who: 'self', scale, value: 1 },
    effects: [
        { kind: 'modifyStat', stat: 'scale', scale, flat: 2 },
        { kind: 'changeScale', scale, op: 'add', amount: 1 },
        { kind: 'flag', flag: 'scaleIgnore', scale },
    ],
});

const summary = async (a: Ability, t: typeof ukT) =>
    joinSegments(await t(), flowSegments(summarizeAbility(a)));

describe('scale names in summaries', () => {
    it.each([
        ['uk', ukT, 'Бойовий дух'],
        ['en', enT, 'Morale'],
    ] as const)('names an unnamed ready scale (%s)', async (_, t, name) => {
        const a = ability('courage');

        const all = [
            await summary(a, t),
            joinSegments(
                await t(),
                summarizeAbility(withScaleNames(a, [COURAGE])).if
            ),
        ].join(' ');

        expect(all).toContain(`${name} +2`);
        expect(all).not.toContain('courage');
    });

    it('uses the name of a campaign scale in effects and conditions', async () => {
        const named = withScaleNames(ability('fear'), [FEAR]);

        const text = await summary(named, ukT);

        expect(text).toContain('Жах +2');
        expect(joinSegments(await ukT(), summarizeAbility(named).if)).toContain(
            'Жах'
        );
        expect(text).not.toContain('fear');
    });

    it('leaves a column of a class table alone', () => {
        const node = { kind: 'damageBonus', flat: { scale: 'fear' } };

        expect(withScaleNames(node, [FEAR])).toEqual(node);
    });

    it('names the scale in the Effects row', async () => {
        const e = makeEffect('aura', {
            abilityEffects: [
                {
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'courage',
                    flat: 2,
                },
            ],
        });

        const lines = effectLines(
            e,
            await ukT(),
            makeParticipant({ id: 'p' }),
            [COURAGE]
        ).map((l) => textOf(l));

        expect(lines).toEqual(['Бойовий дух +2']);
    });
});

describe('formulaParts', () => {
    it('swaps the variables of scales for their names', () => {
        expect(
            formulaParts(
                'scale_fear + floor(scale_fear_chance / 10) + scale_gone',
                [FEAR],
                '?'
            )
        ).toEqual([
            { name: 'Жах', chance: false },
            ' + floor(',
            { name: 'Жах', chance: true },
            ' / 10) + ',
            { name: '?', chance: false },
        ]);
    });
});
