import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import {
    readyEntries,
    restoreReady,
    toOwnCopy,
    upsertMechanic,
} from '@/lib/utils/rules/mechanics/ready/section';
import { parseRules } from '@/lib/utils/rules/schema';

const homm = parseRules({ system: { key: 'homm' } });

const withList = (list: CustomMechanic[]) => ({
    ...homm,
    customMechanics: { list },
});

// a base that offers it and has not been given it
const [standard] = readyEntries(parseRules({ system: { key: 'dnd5e' } }));

describe('readyEntries', () => {
    it('shows an unused ready mechanic switched off', () => {
        expect(standard).toMatchObject({
            added: false,
            modified: false,
            mechanic: { ready: 'counterBlow', enabled: false },
        });
    });

    it('shows the stored copy and whether it was changed', () => {
        const stored = { ...standard!.mechanic, appliesTo: 'heroes' as const };

        expect(readyEntries(withList([stored]))[0]).toMatchObject({
            added: true,
            modified: true,
            mechanic: stored,
        });
    });

    it('gives an unused one an id no mechanic of the DM holds', () => {
        const own = {
            ...toOwnCopy(standard!.mechanic, 'Mine', []),
            id: standard!.mechanic.id,
        };

        expect(readyEntries(withList([own]))[0]?.mechanic.id).not.toBe(own.id);
    });

    it('is not offered to a base its module cannot join', () => {
        expect(readyEntries(parseRules({ system: { key: 'wfrp' } }))).toEqual(
            []
        );
    });
});

describe('upsertMechanic', () => {
    it('turning a ready mechanic on stores it and marks it seeded', () => {
        const next = upsertMechanic(
            { list: [] },
            { ...standard!.mechanic, enabled: true }
        );

        expect(next.list).toHaveLength(1);
        expect(next.seeded).toEqual(['counterBlow']);
    });

    it('editing a switched-off one does not mark it', () => {
        expect(
            upsertMechanic({ list: [] }, standard!.mechanic).seeded
        ).toBeUndefined();
    });

    it('replaces in place and keeps what was seeded', () => {
        const on = { ...standard!.mechanic, enabled: true };

        const next = upsertMechanic(
            { list: [on], seeded: ['counterBlow'] },
            { ...on, enabled: false }
        );

        expect(next).toEqual({
            list: [{ ...on, enabled: false }],
            seeded: ['counterBlow'],
        });
    });
});

describe('restoreReady', () => {
    it('brings the catalog text back and keeps the switch and id', () => {
        const changed: CustomMechanic = {
            ...standard!.mechanic,
            id: 'other',
            name: 'Renamed',
            enabled: true,
            appliesTo: 'units',
        };

        const restored = restoreReady(changed, homm);

        expect(restored).toMatchObject({
            id: 'other',
            name: '',
            enabled: true,
            appliesTo: 'all',
            ability: { id: 'other' },
        });
        expect(readyEntries(withList([restored]))[0]?.modified).toBe(false);
    });
});

describe('toOwnCopy', () => {
    it('drops the origin mark and takes a new id and a name', () => {
        const copy = toOwnCopy(standard!.mechanic, 'Counter', [
            standard!.mechanic,
        ]);

        expect(copy.ready).toBeUndefined();
        expect(copy.id).not.toBe(standard!.mechanic.id);
        expect(copy).toMatchObject({
            name: 'Counter',
            ability: { id: copy.id, name: 'Counter' },
        });
    });
});
