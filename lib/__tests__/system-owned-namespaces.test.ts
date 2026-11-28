import { describe, expect, it } from 'vitest';

import {
    scanOwnedNamespaceUses,
    usesNamespace,
} from '@/scripts/shared/system-ratchet';

describe('owned i18n namespaces', () => {
    it('a namespace declared in a system meta is not used from core', () =>
        expect(scanOwnedNamespaceUses()).toEqual([]));

    it.each([
        ["textRef('lairLog.dmIn')", 'lairLog'],
        ["useTranslations('battleD20.riderChoice')", 'battleD20'],
        ["getTranslations('moraleLog')", 'moraleLog'],
        ['const KEY = "moraleLog.rejectFirst"', 'moraleLog'],
    ])('catches %s', (code, ns) => expect(usesNamespace(code, ns)).toBe(true));

    it('ignores a module id that shares the namespace name', () =>
        expect(
            usesNamespace("modules.includes('inspiration')", 'inspiration')
        ).toBe(false));
});
