import { type FunctionComponent, Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { MODULE_UI, SYSTEM_UI } from '../registry';

import '@/lib/test/install-systems';
import { moduleMetaOf } from '@/lib/utils/rules/systems/catalog';

// vitest resolves the Pages Router build of next/dynamic, which never suspends
vi.mock('next/dynamic', async () => ({
    default: (await import('next/dist/shared/lib/app-dynamic')).default,
}));

const baseOf = (id: string) =>
    moduleMetaOf(id)?.requires?.find((r) => typeof MODULE_UI[r] === 'object') ??
    'd20';

const lazySlots = (
    value: unknown,
    path: string
): [string, FunctionComponent<object>][] => {
    if (typeof value === 'function')
        return (value as FunctionComponent).displayName === 'LoadableComponent'
            ? [[path, value as FunctionComponent<object>]]
            : [];

    if (typeof value !== 'object' || value === null || '$$typeof' in value)
        return [];

    return Object.entries(value).flatMap(([key, child]) =>
        lazySlots(child, `${path}.${key}`)
    );
};

describe('lazy parts of the system uis', () => {
    const slots = Object.entries(MODULE_UI).flatMap(([id, entry]) =>
        lazySlots(
            typeof entry === 'function' ? entry(SYSTEM_UI[baseOf(id)]) : entry,
            id
        )
    );

    it('are found', () => {
        expect(slots.map(([path]) => path)).toEqual(
            expect.arrayContaining(['d20.hero.PathTab', 'wfrpdowntime.DowntimeTab'])
        );
    });

    it('bring their own boundary, so loading one does not hide the page around it', () => {
        expect(
            slots
                .filter(([, Slot]) => {
                    const element = Slot({}) as { type?: unknown };

                    return element.type !== Suspense;
                })
                .map(([path]) => path)
        ).toEqual([]);
    });
});
