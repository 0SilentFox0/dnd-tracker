import { expect, it } from 'vitest';

import { LOCALES, type Namespace } from '@/lib/i18n/config';
import { loadMessages } from '@/lib/i18n/scopes/messages';
import { mergedInto } from '@/lib/utils/rules/systems/meta';

const lookup = (tree: Record<string, unknown>, path: string) =>
    path
        .split('.')
        .reduce<unknown>(
            (node, part) =>
                (node as Record<string, unknown> | undefined)?.[part],
            tree
        );

const path = (prefix: string, value: string) =>
    prefix ? `${prefix}.${value}` : value;

export function expectLabelKeys(
    ns: Namespace,
    prefix: string,
    values: readonly string[]
): void {
    for (const locale of LOCALES) {
        it(`${locale}: ${ns}.${prefix}`, async () => {
            const tree = (
                await loadMessages(locale, [
                    ns,
                    ...(mergedInto(ns) as Namespace[]),
                ])
            )[ns] as Record<string, unknown>;

            for (const value of values)
                expect(
                    typeof lookup(tree, path(prefix, value)),
                    `${ns}.${path(prefix, value)}`
                ).toBe('string');
        });
    }
}
