import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { logDataForPlayer } from '@/lib/utils/characters/resources/log-for-player';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const rules = {
    ...DEFAULT_RULES,
    scales: {
        list: [{ id: 'doom', name: 'Doom', start: 0, visibleTo: 'dm' }],
    },
} as never;

const data = {
    before: { scales: { doom: 1 } },
    after: { scales: { doom: 3 } },
};

describe('the line of a DM resource edit', () => {
    it('names a changed scale with both numbers', () => {
        const line = describeCharacterLog(
            { kind: 'resources_edit', data },
            rules
        );

        expect(line.key).toBe('rest.log.resourcesEditScales');
        expect(JSON.stringify(line.textParams)).toContain('Doom');
    });

    it('gives a player no hidden number', () => {
        const line = describeCharacterLog(
            { kind: 'resources_edit', data: logDataForPlayer(data, () => true, rules) },
            rules
        );

        expect(line).toEqual({ key: 'rest.log.resourcesEdit' });
    });
});

describe('the line of a payment switch', () => {
    const switched = {
        from: 'scale:doom',
        to: 'mana',
        before: {},
        after: {},
        view: {
            before: { kind: 'none' },
            after: {
                kind: 'mana',
                name: '',
                color: '#000',
                left: 140,
                max: 270,
            },
        },
    };

    it('gives a player no scale id', () => {
        const seen = logDataForPlayer(switched, () => true, rules);

        expect(seen.from).toBe('scale');
        expect(JSON.stringify(seen)).not.toContain('doom');
    });

    it('names the kinds and what is left', () => {
        const line = describeCharacterLog(
            { kind: 'magic_convert', data: switched },
            rules
        );

        expect(line.key).toBe('rest.log.magicConvert');
        expect(line.textParams).toMatchObject({
            from: { message: 'rest.log.payment.scale' },
            to: { message: 'rest.log.payment.mana' },
        });
        expect(line.textParams?.left).toMatchObject({
            params: { left: 140, max: 270 },
        });
    });

    it('names slots only when the system side has them', () => {
        const from = (before: unknown) =>
            describeCharacterLog(
                {
                    kind: 'magic_convert',
                    data: {
                        ...switched,
                        from: 'system',
                        view: { ...switched.view, before },
                    },
                },
                rules
            ).textParams?.from;

        expect(from({ kind: 'slots', rows: [] })).toMatchObject({
            message: 'rest.log.payment.slots',
        });
        expect(from({ kind: 'none' })).toMatchObject({
            message: 'rest.log.payment.system',
        });
    });
});
