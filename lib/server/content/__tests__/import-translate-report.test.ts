import { describe, expect, it, vi } from 'vitest';

import { stubImportDeps } from '@/lib/server/content/__tests__/stub-import-deps';

vi.mock('@/lib/utils/api/response/translate-error', () => ({
    requestTranslator: vi.fn(),
}));

import { API_ERRORS } from '@/lib/constants/api-errors';
import { importContent } from '@/lib/server/content/import/import-content';
import { translateImportReport } from '@/lib/server/content/import/translate-report';
import { createClassSchema } from '@/systems/d20/rules/classes/schema';
import type { ImportReport } from '@/types/content/import';

const getTranslator = async (locale: 'en' | 'uk') =>
    (
        await vi.importActual<typeof import('@/lib/i18n/translate/translator')>(
            '@/lib/i18n/translate/translator'
        )
    ).getTranslator(locale);

const report = (
    issues: ImportReport['results'][number]['issues']
): ImportReport => ({
    dryRun: true,
    counts: { created: 0, updated: 0, skipped: 0, error: 1 },
    results: [{ row: 1, status: 'error', issues }],
});

describe('translateImportReport', () => {
    it('перекладає ключі з параметрами і прибирає службові поля (en)', async () => {
        const t = await getTranslator('en');

        const out = translateImportReport(
            t,
            report([
                {
                    level: 'error',
                    message: API_ERRORS.CLASS_NAME_TAKEN,
                    params: { name: 'Mage' },
                },
                {
                    level: 'error',
                    message: 'validation.min',
                    minimum: 3,
                    field: 'name',
                },
                { level: 'error', message: API_ERRORS.IMPORT_ROW_FAILED },
                { level: 'warning', message: 'Сирий український текст' },
            ])
        );

        const messages = out.results[0].issues.map((i) => i.message);

        expect(messages[0]).toContain('Mage');
        expect(messages[1]).toContain('3');
        expect(messages[2]).toBe('Could not save the row');
        expect(messages[3]).toBe('Сирий український текст');
        expect(messages.every((m) => !/^(errors|validation)\./.test(m))).toBe(
            true
        );
        expect(JSON.stringify(out)).not.toMatch(/"params"|"minimum"|"maximum"/);
    });

    it('переносить params з Zod-проблеми імпорту (ключ повтореної колонки)', async () => {
        const resource = {
            schemas: { create: createClassSchema, update: createClassSchema },
            access: { list: 'member', item: 'member' },
            invalidates: [],
        } as never;

        const deps = stubImportDeps({
            resource: () => resource,
            loadNames: async () => [],
        });

        const column = {
            key: 'focus',
            label: 'Focus',
            values: Array(20).fill(''),
        };

        const rep = await importContent(
            {
                campaignId: 'c1',
                userId: 'u',
                isDM: true,
                via: 'session',
                scopes: null,
            },
            'classes',
            {
                rows: [{ name: 'Monk', columns: [column, column] }],
                mode: 'create',
                dryRun: true,
            },
            deps
        );

        const out = translateImportReport(await getTranslator('en'), rep);

        const messages = out.results[0].issues.map((i) => i.message).join('|');

        expect(messages).toContain('focus');
        expect(messages).not.toContain('{key}');
    });

    it('перекладає ключі підписів і вкладені деталі імпорту CSV за локаллю', async () => {
        const issues: ImportReport['results'][number]['issues'] = [
            {
                field: 'maxHp',
                level: 'warning' as const,
                message: 'contentImport.issues.columnSkipped',
                params: {
                    got: 'багато',
                    field: 'contentImport.fields.units.maxHp',
                    detail: 'contentImport.details.integerExpectedGot',
                    value: 'багато',
                },
            },
            {
                field: 'raceId',
                level: 'error' as const,
                message: 'contentImport.issues.refNotFound',
                params: {
                    field: 'contentImport.fields.units.raceId',
                    value: 'Ельфи',
                    kind: 'contentImport.kinds.races',
                },
            },
        ];

        expect(
            translateImportReport(
                await getTranslator('en'),
                report(issues)
            ).results[0].issues.map((i) => i.message)
        ).toEqual([
            'Column “HP”: An integer is expected, got “багато” — the value “багато” was skipped',
            'Race: “Ельфи” not found (Races)',
        ]);
        expect(
            translateImportReport(
                await getTranslator('uk'),
                report(issues)
            ).results[0].issues.map((i) => i.message)
        ).toEqual([
            'Колонка «ХП»: Очікується ціле число, отримано «багато» — значення «багато» пропущено',
            'Раса: не знайдено «Ельфи» (Раси)',
        ]);
    });
});
