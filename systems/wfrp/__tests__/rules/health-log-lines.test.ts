import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { dynamicTextRef } from '@/lib/i18n/translate/text-ref';
import { renameLines } from '@/lib/utils/battle/log/lines';
import { parseRules } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import enAbility from '@/messages/en/abilityText.json';
import enLog from '@/messages/en/battleLog.json';
import enWfrp from '@/messages/en/battleWfrp.json';
import ukAbility from '@/messages/uk/abilityText.json';
import ukLog from '@/messages/uk/battleLog.json';
import ukWfrp from '@/messages/uk/battleWfrp.json';

const words = ruleSystemOf(parseRules({ system: { key: 'wfrp' } }))
    .progression.hpLabel.logLines!;

const flat = (tree: object, path: string): [string, string][] =>
    Object.entries(tree).flatMap(([key, value]) =>
        typeof value === 'string'
            ? [[`${path}.${key}`, value] as [string, string]]
            : flat(value as object, `${path}.${key}`)
    );

const params = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

// said only by mechanics the composition does not have, and the change line, which has its own slot
const NOT_SAID = ['battleLog.details.hpChange', 'battleLog.death.wake'];

describe.each([
    ['uk', ukLog, ukAbility, ukWfrp],
    ['en', enLog, enAbility, enWfrp],
])('wfrp words of the battle log (%s)', (_locale, log, ability, own) => {
    const core = new Map([
        ...flat(log, 'battleLog'),
        ...flat(ability, 'abilityText'),
    ]);

    const said = new Map(flat(own, 'battleWfrp'));

    it('answers every core line that names health', () => {
        const naming = [...core]
            .filter(([, text]) => /\bHP\b/.test(text))
            .map(([key]) => key)
            .filter((key) => !NOT_SAID.includes(key));

        expect(Object.keys(words).sort()).toEqual(naming.sort());
    });

    it('takes the same values and does not say HP', () => {
        for (const [from, to] of Object.entries(words)) {
            expect(said.get(to), to).toBeDefined();
            expect(said.get(to)).not.toMatch(/\bHP\b/);
            expect(params(said.get(to)!), to).toEqual(params(core.get(from)!));
        }
    });
});

describe('renameLines', () => {
    it('renames a stored ref and the refs inside it, and keeps plain text', () => {
        const stored = dynamicTextRef('battleLog.dm.hpChanged', {
            name: 'Otto',
            old: 5,
            new: dynamicTextRef('battleLog.turn.hot', { name: 'a' }),
        });

        expect(renameLines(stored, words)).toEqual(
            dynamicTextRef(words['battleLog.dm.hpChanged'], {
                name: 'Otto',
                old: 5,
                new: dynamicTextRef(words['battleLog.turn.hot'], { name: 'a' }),
            })
        );
        expect(renameLines('HP 5', words)).toBe('HP 5');
        expect(renameLines(stored, undefined)).toBe(stored);
    });
});
