// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ColumnsStep } from '../steps/ColumnsStep';
import { FileStep } from '../steps/FileStep';
import { PreviewStep } from '../steps/PreviewStep';
import { ResultStep } from '../steps/ResultStep';

import type { ContentImportState } from '@/lib/hooks/content-import';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { IMPORT_SPECS } from '@/lib/utils/content/import';
import type { ImportReport } from '@/types/content-import';

enableRealIntl();
afterEach(cleanup);

const render = (ui: React.ReactElement, locale: 'uk' | 'en' = 'uk') =>
    renderWithIntl(ui, {
        locale,
        namespaces: ['common', 'validation', 'contentImport'],
    });

const REPORT = (n: number, dryRun: boolean): ImportReport => ({
    dryRun,
    results: Array.from({ length: n }, (_, i) =>
        i === 0
            ? {
                  row: 1,
                  status: 'error' as const,
                  name: 'Біс',
                  issues: [
                      {
                          field: 'maxHp',
                          level: 'error' as const,
                          message: 'ХП: Очікується ціле число',
                      },
                  ],
              }
            : {
                  row: i + 1,
                  status: 'created' as const,
                  name: `Юніт ${i + 1}`,
                  issues: [],
              }
    ),
    counts: { created: n - 1, updated: 0, skipped: 0, error: 1 },
});

function wizard(over: Partial<ContentImportState> = {}): ContentImportState {
    return {
        spec: IMPORT_SPECS.units,
        step: 'columns',
        file: {
            name: 'u.csv',
            table: {
                format: 'csv',
                headers: ['Назва', 'Хто'],
                rows: [{ Назва: 'Біс', Хто: 'Демони' }],
            },
        },
        mapping: {
            value: { Назва: null, Хто: 'raceId' },
            set: vi.fn(),
            missing: [IMPORT_SPECS.units.fields[0]],
        },
        ai: {
            available: false,
            busy: false,
            notes: [],
            suggest: vi.fn(async () => {}),
        },
        mode: { value: 'create', set: vi.fn() },
        preview: null,
        result: null,
        status: { busy: false, progress: null, error: null },
        actions: {
            selectFile: vi.fn(),
            runPreview: vi.fn(),
            runImport: vi.fn(),
            back: vi.fn(),
            reset: vi.fn(),
            downloadErrors: vi.fn(),
        },
        urls: { example: '/api/campaigns/c1/content-import/units/example.csv' },
        ...over,
    } as unknown as ContentImportState;
}

describe('FileStep', () => {
    it('forgets the picked file, so the same corrected file can be picked again', async () => {
        const w = wizard({ step: 'file' });

        await render(<FileStep wizard={w} />, 'en');

        const input = document.querySelector<HTMLInputElement>(
            'input[type="file"]'
        )!;

        const file = new File(['a'], 'units.csv');

        const cleared = vi.fn();

        Object.defineProperty(input, 'value', {
            configurable: true,
            get: () => 'C:\\fakepath\\units.csv',
            set: cleared,
        });
        fireEvent.change(input, { target: { files: [file] } });

        expect(w.actions.selectFile).toHaveBeenCalledWith(file);
        expect(cleared).toHaveBeenCalledWith('');
    });
});

describe('ColumnsStep', () => {
    it("підсвічує незіставлені обов'язкові поля, показує приклад значення", async () => {
        await render(<ColumnsStep wizard={wizard()} />);

        expect(screen.getByRole('alert').textContent).toBe(
            "Не зіставлено обов'язкові поля: Назва"
        );
        expect(screen.getByText('Демони')).toBeTruthy();
    });

    it("попереджає, коли кілька колонок ведуть в одне поле, що не з'єднується", async () => {
        const w = wizard({
            mapping: {
                value: {
                    Назва: 'name',
                    Хто: 'maxHp',
                    Ще: 'maxHp',
                    А: 'abilities',
                    Б: 'abilities',
                },
                set: vi.fn(),
                missing: [],
            } as unknown as ContentImportState['mapping'],
        });

        await render(<ColumnsStep wizard={w} />);

        expect(screen.getByRole('status').textContent).toBe(
            'Кілька колонок → одне поле, використано першу: ХП'
        );
    });

    it('кнопка AI — лише коли ключ є', async () => {
        await render(<ColumnsStep wizard={wizard()} />);

        expect(
            screen.queryByRole('button', { name: 'Підказати AI' })
        ).toBeNull();
        cleanup();

        const w = wizard({
            ai: {
                available: true,
                busy: false,
                notes: ['Перевірте ХП'],
                suggest: vi.fn(async () => {}),
            },
        });

        await render(<ColumnsStep wizard={w} />);
        fireEvent.click(screen.getByRole('button', { name: 'Підказати AI' }));

        expect(w.ai.suggest).toHaveBeenCalled();
        expect(screen.getByText('Перевірте ХП')).toBeTruthy();
    });
});

describe('English', () => {
    it('renders the columns step without raw keys', async () => {
        const { container } = await render(
            <ColumnsStep wizard={wizard()} />,
            'en'
        );

        expect(screen.getByRole('alert').textContent).toBe(
            'Required fields are not mapped: Name'
        );
        expect(container.textContent).not.toMatch(/contentImport\./);
    });
});

describe('PreviewStep', () => {
    it('shows a failed row past the first fifty', async () => {
        const report = REPORT(60, true);

        report.results.push(report.results.shift()!);

        await render(
            <PreviewStep
                wizard={wizard({ step: 'preview', preview: report })}
            />
        );

        expect(screen.getByText('ХП: Очікується ціле число')).toBeTruthy();
    });

    it('лічильники, помилки рядків, перші 50 рядків, звіт помилок', async () => {
        const w = wizard({ step: 'preview', preview: REPORT(60, true) });

        await render(<PreviewStep wizard={w} />);

        expect(screen.getByText('Буде створено: 59')).toBeTruthy();
        expect(screen.getByText('ХП: Очікується ціле число')).toBeTruthy();
        expect(screen.getAllByRole('row')).toHaveLength(51);
        expect(screen.getByText('Показано перші 50 з 60')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'Завантажити звіт помилок CSV' })
        );

        expect(w.actions.downloadErrors).toHaveBeenCalled();
    });
});

describe('ResultStep', () => {
    it('names why a row failed', async () => {
        await render(
            <ResultStep
                wizard={wizard({ step: 'result', result: REPORT(3, false) })}
            />
        );

        expect(screen.getByRole('list', { name: 'Помилки' })).toBeTruthy();
        expect(
            screen.getByText('1. Біс: ХП: Очікується ціле число')
        ).toBeTruthy();
    });

    it('підсумок і помилка часткового запису', async () => {
        await render(
            <ResultStep
                wizard={wizard({
                    step: 'result',
                    result: REPORT(3, false),
                    status: {
                        busy: false,
                        progress: null,
                        error: 'Мережа. Записано частин: 1 з 2',
                    },
                })}
            />
        );

        expect(screen.getByText('Створено: 2')).toBeTruthy();
        expect(screen.getByRole('alert').textContent).toBe(
            'Мережа. Записано частин: 1 з 2'
        );
    });
});
