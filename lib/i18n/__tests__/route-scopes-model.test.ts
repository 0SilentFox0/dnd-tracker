import { describe, expect, it } from 'vitest';

import { NAMESPACES } from '../config';

import {
    CAMPAIGN_BASE,
    PACKS,
    ROUTE_SCOPES,
    routeNamespaces,
    systemPackScope,
} from '@/lib/i18n/scopes/route-scopes';

describe('route scope model', () => {
    it('every pack namespace exists and packs do not repeat the base', () => {
        for (const ns of Object.values(PACKS).flat()) {
            expect(NAMESPACES).toContain(ns);
            expect(CAMPAIGN_BASE).not.toContain(ns);
        }
    });

    it('every route points at known packs', () => {
        for (const packs of Object.values(ROUTE_SCOPES))
            for (const pack of packs) expect(PACKS).toHaveProperty(pack);
    });

    it('a null system gets only core namespaces', () => {
        expect(routeNamespaces('[id]/battles', null)).toEqual(
            expect.arrayContaining(['battle', 'battleLog'])
        );
        expect(
            routeNamespaces('[id]/battles', null).some((ns) =>
                ns.startsWith('wfrp')
            )
        ).toBe(false);
    });

    it('wfrp keeps every namespace it had before on the matching routes', () => {
        const wfrp = { key: 'wfrp' };

        expect(routeNamespaces('[id]/battles', wfrp)).toEqual(
            expect.arrayContaining(['battleWfrp'])
        );
        expect(routeNamespaces('[id]/character', wfrp)).toEqual(
            expect.arrayContaining([
                'wfrpEquipment',
                'wfrpMagic',
                'wfrpAdvancement',
                'wfrpDowntime',
                'wfrpCorruption',
            ])
        );
        expect(routeNamespaces('[id]/character/draft', wfrp)).toEqual(
            expect.arrayContaining(['wfrpCreation', 'wfrpStory'])
        );
        expect(routeNamespaces('[id]/dm/rules', wfrp)).toEqual(
            expect.arrayContaining([
                'battleWfrp',
                'wfrpDowntime',
                'wfrpCorruption',
                'wfrpCareers',
                'wfrpMagic',
            ])
        );
        expect(routeNamespaces('[id]/character', wfrp)).toContain(
            'wfrpCareers'
        );
        expect(routeNamespaces('[id]/dm/rules', null)).not.toContain('battle');
    });

    it('a builtin module that is switched off takes its texts away', () => {
        const off = { key: 'wfrp', modules: ['-wfrpdowntime'] };

        for (const route of [
            '[id]/character',
            '[id]/dm/characters',
            '[id]/dm/rules',
        ] as const) {
            expect(routeNamespaces(route, { key: 'wfrp' })).toContain(
                'wfrpDowntime'
            );
            expect(routeNamespaces(route, off)).not.toContain('wfrpDowntime');
        }

        for (const route of ['[id]/character', '[id]/dm/rules'] as const) {
            const scope = routeNamespaces(route, {
                key: 'wfrp',
                modules: ['-wfrpcorruption'],
            });

            expect(scope).not.toContain('wfrpCorruption');
            expect(scope).toContain('wfrpCareers');
            expect(
                routeNamespaces(route, {
                    key: 'wfrp',
                    modules: [
                        '-wfrpcareers',
                        '-wfrpcreation',
                        '-wfrpdowntime',
                        '-wfrpmagic',
                    ],
                })
            ).not.toContain('wfrpCareers');
        }

        const draft = routeNamespaces('[id]/character/draft', {
            key: 'wfrp',
            modules: ['-wfrpcreation'],
        });

        expect(draft).not.toContain('wfrpCreation');
        expect(draft).not.toContain('wfrpStory');
    });

    it('the magic texts leave with their module, a battle keeps them for its log', () => {
        const off = { key: 'wfrp', modules: ['-wfrpmagic'] };

        for (const route of ['[id]/character', '[id]/dm/rules'] as const)
            expect(routeNamespaces(route, off)).not.toContain('wfrpMagic');

        expect(
            routeNamespaces('[id]/dm/spells/new', { key: 'wfrp' })
        ).toContain('wfrpMagicEditor');
        expect(routeNamespaces('[id]/dm/spells/new', off)).not.toContain(
            'wfrpMagicEditor'
        );
        expect(routeNamespaces('[id]/battles', off)).toContain('wfrpMagic');
    });

    it('module-owned DM sections carry the import/export/copy texts', () => {
        for (const route of [
            '[id]/dm/classes',
            '[id]/dm/backgrounds',
            '[id]/dm/system',
        ] as const)
            expect(routeNamespaces(route, null)).toEqual(
                expect.arrayContaining([
                    'compendium',
                    'contentImport',
                    'contentCopy',
                ])
            );
    });

    it('a d20 campaign gets battleD20 only through the battle pack', () => {
        expect(
            systemPackScope({ key: 'dnd5e', modules: [] }, 'battle')
        ).toContain('battleD20');
        expect(
            systemPackScope({ key: 'dnd5e', modules: [] }, 'characterSheet')
        ).not.toContain('battleD20');
    });

    it('the battle route also carries the module log scopes', () => {
        expect(
            routeNamespaces('[id]/battles', {
                key: 'dnd5e',
                modules: ['morale'],
            })
        ).toEqual(expect.arrayContaining(['moraleLog', 'battleMorale']));
    });
});
