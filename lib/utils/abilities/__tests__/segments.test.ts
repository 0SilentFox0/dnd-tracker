import { describe, expect, it } from 'vitest';

import {
    renderSegment,
    renderSegments,
    seg,
    segmentsDealDamage,
    segmentsLine,
} from '../segments';

import { dynamicTextRef } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';

const MESSAGES: Record<string, string> = {
    plain: 'просто',
    num: '{n} разів',
    wrap: '({inner})',
    list: '[{items}]',
};

const t = ((key: string, values?: Record<string, string | number>) =>
    (MESSAGES[key] ?? key).replace(/\{(\w+)\}/g, (_, k) =>
        String(values?.[k])
    )) as Translator;

describe('renderSegment', () => {
    it('renders a plain key', () => {
        expect(renderSegment(t, seg('plain'))).toBe('просто');
    });

    it('passes numeric params', () => {
        expect(renderSegment(t, seg('num', { n: 5 }))).toBe('5 разів');
    });

    it('renders a nested segment param', () => {
        expect(
            renderSegment(t, seg('wrap', { inner: seg('num', { n: 2 }) }))
        ).toBe('(2 разів)');
    });

    it('joins a segment array with comma', () => {
        expect(
            renderSegment(
                t,
                seg('list', { items: [seg('plain'), seg('num', { n: 1 })] })
            )
        ).toBe('[просто, 1 разів]');
    });

    it('joins with a custom separator', () => {
        expect(
            renderSegment(
                t,
                seg('list', {
                    items: { join: ' / ', items: [seg('plain'), seg('plain')] },
                })
            )
        ).toBe('[просто / просто]');
    });

    it('falls back to the key when missing', () => {
        expect(renderSegment(t, seg('missing.key'))).toContain('missing.key');
    });

    it('renders a list', () => {
        expect(renderSegments(t, [seg('plain'), seg('num', { n: 3 })])).toEqual(
            ['просто', '3 разів']
        );
    });
});

// an effect in the editor loses a field for as long as its input is empty
describe('a param that is not filled in yet', () => {
    const cleared = seg('wrap', { inner: undefined });

    it('renders as a question mark', () => {
        expect(renderSegment(t, cleared)).toBe('(?)');
    });

    it('does not break the battle log line and the damage check', () => {
        expect(segmentsLine([cleared])).toEqual(
            dynamicTextRef('abilityRegistry.wrap', { inner: '?' })
        );
        expect(segmentsDealDamage([cleared])).toBe(false);
    });
});

describe('segmentsDealDamage', () => {
    it('detects damage and dot, also nested in params', () => {
        expect(segmentsDealDamage([seg('summary.effects.dealDamage')])).toBe(true);
        expect(segmentsDealDamage([seg('summary.effects.dot')])).toBe(true);
        expect(segmentsDealDamage([seg('summary.effects.heal')])).toBe(false);
        expect(
            segmentsDealDamage([
                seg('summary.effects.heal', {
                    inner: seg('summary.effects.dealDamage'),
                }),
            ])
        ).toBe(true);
        expect(
            segmentsDealDamage([
                seg('x', { list: { join: ',', items: [seg('summary.effects.dot')] } }),
            ])
        ).toBe(true);
    });
});
