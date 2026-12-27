import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { parsePack } from '@/lib/server/campaigns/rules-share/import';

const pack = {
    format: 'critnest.rules',
    v: 1,
    system: { key: 'homm', modules: [] },
    mechanics: [],
    scales: [],
    conditions: [],
};

const { format: _format, ...noFormat } = pack;

const { v: _v, ...noVersion } = pack;

describe('parsePack', () => {
    it.each([
        ['another JSON object', { hello: 1 }],
        ['no format', noFormat],
        ['no format and a later version', { ...noFormat, v: 2 }],
        ['a wrong format', { ...pack, format: 'other' }],
        ['the right format without a version', noVersion],
    ])('says %s is not a rules file', (_name, raw) => {
        expect(() => parsePack(raw)).toThrow(API_ERRORS.RULES_PACK_FORMAT);
    });

    it('says a later version is newer', () => {
        expect(() => parsePack({ ...pack, v: 2 })).toThrow(
            API_ERRORS.RULES_PACK_NEWER
        );
    });

    it('reads its own version', () => {
        expect(parsePack(pack).v).toBe(1);
    });
});
