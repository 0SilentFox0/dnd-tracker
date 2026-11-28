import { describe, expect, it } from 'vitest';

import {
    classifyRow,
    type CoverageRow,
    finalVerdict,
} from '@/scripts/content/lib/classify';
import { rowFromRaw } from '@/scripts/content/lib/load';

const row = (over: Partial<CoverageRow>): CoverageRow => ({
    slug: 's',
    name: 'S',
    set: 'spells',
    effects: [],
    readsMarks: [],
    hasAttribute: false,
    otherMechanics: false,
    ...over,
});

const readers = new Set<string>(['read']);

describe('grantAbility rows', () => {
    const grant = (effects: unknown[]) =>
        rowFromRaw(
            { spellEffects: [{ kind: 'grantAbility', ability: { effects } }] },
            'spells'
        );

    it('counts as note-only when the granted ability only has notes', () => {
        expect(
            classifyRow(grant([{ kind: 'note', text: 'x' }]), readers)
        ).toBe('noteOnly');
    });

    it('counts as structured when the granted ability does something', () => {
        expect(
            classifyRow(grant([{ kind: 'changeMorale', delta: 1 }]), readers)
        ).toBe('structured');
    });
});

describe('classifyRow', () => {
    it('manual', () => {
        expect(
            classifyRow(
                row({
                    executionMode: 'manual',
                    effects: [{ kind: 'dealDamage' }],
                }),
                readers
            )
        ).toBe('manual');
    });

    it('empty', () => {
        expect(classifyRow(row({}), readers)).toBe('empty');
    });

    it('noteOnly', () => {
        expect(classifyRow(row({ effects: [{ kind: 'note' }] }), readers)).toBe(
            'noteOnly'
        );
    });

    it('markUnread', () => {
        expect(
            classifyRow(
                row({ effects: [{ kind: 'mark', markId: 'orphan' }] }),
                readers
            )
        ).toBe('markUnread');
    });

    it('mark that is read elsewhere is structured', () => {
        expect(
            classifyRow(
                row({ effects: [{ kind: 'mark', markId: 'read' }] }),
                readers
            )
        ).toBe('structured');
    });

    it('flagUnread is unreachable while UNREAD_FLAG_KEYS is empty', () => {
        expect(
            classifyRow(
                row({ effects: [{ kind: 'flag', key: 'sense' }] }),
                readers
            )
        ).toBe('structured');
    });

    it('attribute-only row is structured', () => {
        expect(classifyRow(row({ hasAttribute: true }), readers)).toBe(
            'structured'
        );
    });

    it('zone terrain or feat choices (otherMechanics) are structured, not empty', () => {
        expect(classifyRow(row({ otherMechanics: true }), readers)).toBe(
            'structured'
        );
        expect(
            classifyRow(
                row({
                    set: 'feats',
                    otherMechanics: true,
                    effects: [{ kind: 'note' }],
                }),
                readers
            )
        ).toBe('structured');
    });

    it('structured', () => {
        expect(
            classifyRow(row({ effects: [{ kind: 'dealDamage' }] }), readers)
        ).toBe('structured');
    });
});

describe('finalVerdict', () => {
    it('auto NONE classes override an optimistic verdict', () => {
        expect(finalVerdict('noteOnly', 'FULL')).toBe('NONE');
        expect(finalVerdict('markUnread', 'FULL')).toBe('NONE');
    });

    it('structured keeps the manual verdict', () => {
        expect(finalVerdict('structured', 'PARTIAL')).toBe('PARTIAL');
    });

    it('structured without a verdict is UNREVIEWED', () => {
        expect(finalVerdict('structured')).toBe('UNREVIEWED');
    });

    it('flagUnread caps FULL at PARTIAL', () => {
        expect(finalVerdict('flagUnread', 'FULL')).toBe('PARTIAL');
        expect(finalVerdict('flagUnread', 'NONE')).toBe('NONE');
    });
});
