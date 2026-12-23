import { describe, expect, it } from 'vitest';

import { aiSettingOf } from '@/lib/ai/setting';
import { RULE_SYSTEM_KEYS } from '@/lib/utils/rules/systems/meta';

const textOf = (key: string) =>
    Object.values(aiSettingOf({ system: { key } })).join('\n');

describe('aiSettingOf', () => {
    it('only the homm preset names Heroes of Might and Magic', () => {
        expect(
            RULE_SYSTEM_KEYS.filter((key) => /might and magic/i.test(textOf(key)))
        ).toEqual(['homm']);
    });

    it('wfrp has a grim world of its own, without trademark names', () => {
        expect(textOf('wfrp')).toMatch(/grim/i);
        expect(textOf('wfrp')).not.toMatch(
            /warhammer|wfrp|old world|sigmar|games workshop|d&d/i
        );
    });

    it('a base without a setting is a neutral fantasy campaign', () => {
        expect(aiSettingOf({ system: { key: 'd20' } })).toEqual({
            campaign: 'a fantasy tabletop campaign',
            portrait: 'Fantasy character portrait',
        });
    });
});
