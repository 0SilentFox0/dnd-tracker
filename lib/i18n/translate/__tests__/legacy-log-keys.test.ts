import { describe, expect, it } from 'vitest';

import { currentLogKey } from '../legacy-log-keys';

import { LOCALES } from '@/lib/i18n/config';
import { localSource } from '@/lib/i18n/scopes/local-source';
import { textOf } from '@/lib/i18n/test/text';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { decodeLog } from '@/lib/utils/battle/log/codec';

const OLD_KEYS = [
    'battleLog.morale.extra',
    'battleLog.morale.notFound',
    'battleLog.reject.moraleFirst',
    'battleLog.reject.abilityIsLair',
    'battleLog.dm.lairIn',
    'battleLog.dm.lairOut',
    'battleLog.legendary.action',
    'battleLog.legendary.use',
    'battleLog.legendary.run',
    'battleLog.legendary.useLair',
    'battleLog.legendary.runLair',
    'battleLog.round.lair',
    'battleLog.rollMode.inspiration',
    'retaliationLog.title',
    'retaliationLog.noun',
    'retaliationLog.result',
    'retaliationLog.actionKind',
    'battle.result.retaliation',
    'battleCommon.actionKinds.morale_skip',
    'battleLog.damage.rows.archetype',
    'battleLog.damage.rows.archetypeNamed',
    'battleLog.damage.rows.archetypeOf.mage',
    'battleLog.damage.steps.archetype',
    'battleWfrp.psychology.fear',
    'battleWfrp.psychology.terror',
    'battleWfrp.passion.hatred',
    'battleWfrp.log.fearCleansed',
    'battleWfrp.log.psychologyPassHidden',
    'battleWfrp.log.psychologyFail',
    'battleWfrp.log.psychologyFailHidden',
    'battleWfrp.log.passionRage',
    'battleWfrp.log.frenzyStart',
    'battleWfrp.log.intimidateNoEffect',
    'errors.castUnit.mana',
    'errors.castUnit.health',
    'errors.castUnit.copy',
    'errors.castUnit.charge',
];

const lookup = (tree: Record<string, unknown>, path: string) =>
    path
        .split('.')
        .reduce<unknown>(
            (node, part) =>
                (node as Record<string, unknown> | undefined)?.[part],
            tree
        );

describe('legacy log keys', () => {
    it.each(OLD_KEYS)('%s resolves to a key that exists', async (old) => {
        const key = currentLogKey(old);

        const [ns, ...rest] = key.split('.');

        expect(key).not.toBe(old);

        for (const locale of LOCALES) {
            const tree = await localSource.load(locale, ns as 'moraleLog');

            expect(
                typeof lookup(tree, rest.join('.')),
                `${locale}: ${key}`
            ).toBe('string');
        }
    });

    it.each(LOCALES)(
        'a stored old log renders the module texts in %s with no module on',
        (locale) => {
            const stored = [
                { m: 'm|extra', p: { n: 'Orc', i: 'x' } },
                { message: 'battleLog.dm.lairIn', params: { name: 'Orc' } },
            ];

            const [morale, lair] = decodeLog(stored as never);

            expect(textOf(morale as never, locale)).toContain('Orc');
            expect(textOf(lair as never, locale)).toBe(
                locale === 'uk' ? '🏰 Orc: у лігві' : '🏰 Orc: in the lair'
            );
            expect(
                textOf(textRef('lairLog.dmIn', { name: 'Orc' }), locale)
            ).toBe(textOf(lair as never, locale));
            expect(
                textOf(
                    dynamicTextRef('battleLog.morale.extra', { name: 'Orc' }),
                    locale
                )
            ).toBe(
                textOf(
                    textRef('moraleLog.check.extra', { name: 'Orc' }),
                    locale
                )
            );
        }
    );
});
