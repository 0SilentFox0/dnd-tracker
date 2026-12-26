import { createTranslator } from 'use-intl/core';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import {
    durationSeg,
    joinSegments,
    nameScales,
} from '@/lib/utils/abilities/segments';
import messages from '@/messages/uk/abilityRegistry.json';

const t = createTranslator({
    locale: 'uk',
    messages: { abilityRegistry: messages },
    namespace: 'abilityRegistry',
}) as unknown as Parameters<typeof joinSegments>[0];

const text = (formula: string, scales?: Parameters<typeof nameScales>[1]) =>
    joinSegments(t, nameScales([amountSegment({ formula })], scales ?? []));

describe('a formula with a scale variable', () => {
    it('reads the ready scale by its translated name without a campaign', () => {
        expect(text('5*scale_courage')).toBe('(5*Бойовий дух)');
    });

    it('reads the campaign name of a renamed or custom scale', () => {
        expect(
            text('5*scale_courage + scale_grit', [
                { id: 'courage', name: 'Відвага', ready: 'courage' },
                { id: 'grit', name: 'Гарт' },
            ])
        ).toBe('(5*Відвага + Гарт)');
    });

    it('keeps the translated name of an unnamed ready scale under another id', () => {
        expect(
            text('scale_courage_2', [
                { id: 'courage_2', name: '', ready: 'courage' },
            ])
        ).toBe('(Бойовий дух)');
    });

    it('names the chance of a scale and the duration formula', () => {
        expect(text('scale_courage_chance')).toBe('(Бойовий дух: шанс)');
        expect(
            joinSegments(t, [durationSeg({ formula: 'scale_courage' })])
        ).toBe('(Бойовий дух) раундів');
    });
});
