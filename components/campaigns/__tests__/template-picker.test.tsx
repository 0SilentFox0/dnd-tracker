// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TemplatePicker } from '@/components/campaigns/templates/TemplatePicker';
import type { TemplateCard } from '@/types/campaign/campaigns';

const card = (id: string, name: string): TemplateCard => ({
    id,
    name,
    description: null,
    visibility: 'official',
    counts: { races: 2, units: 5, spells: 1 },
});

vi.mock('@/lib/hooks/campaigns', () => ({
    useTemplates: () => ({
        data: {
            official: [card('o1', 'Heroes'), card('o2', 'HoMM')],
            mine: [card('m1', 'Мій шаблон')],
        },
    }),
    useBundleFilePicker: (onPick: (file: unknown) => void) => ({
        file: new File(['{}'], 'c.json'),
        status: { error: null, success: null, isLoading: false },
        actions: {
            handleFileChange: () => undefined,
            handleImport: async () =>
                onPick({ name: 'c.json', bundle: {}, entities: 3 }),
            reset: () => undefined,
        },
    }),
}));

describe('TemplatePicker', () => {
    afterEach(cleanup);

    it('пояснює, що таке шаблон, і показує лічильники обраного', () => {
        render(
            <TemplatePicker value={{ templateId: 'o1' }} onChange={vi.fn()} />
        );

        expect(screen.getByText('campaigns.templatePicker.intro')).toBeTruthy();
        expect(
            screen.getAllByText(
                'campaigns.templatePicker.counts.races {"count":2} · campaigns.templatePicker.counts.units {"count":5} · campaigns.templatePicker.counts.spells {"count":1}'
            )
        ).toBeTruthy();
    });

    it('вибір плитки віддає templateId, «Без шаблону» — null', () => {
        const onChange = vi.fn();

        render(
            <TemplatePicker value={{ templateId: 'o1' }} onChange={onChange} />
        );
        fireEvent.click(screen.getByRole('button', { name: 'HoMM' }));
        expect(onChange).toHaveBeenLastCalledWith({ templateId: 'o2' });
        fireEvent.click(
            screen.getByRole('button', {
                name: 'campaigns.templatePicker.none',
            })
        );
        expect(onChange).toHaveBeenLastCalledWith({ templateId: null });
    });

    it('вкладки: офіційні плитки, а «Мої» та «Скоро» у комюніті', () => {
        render(<TemplatePicker value={{}} onChange={vi.fn()} />);

        expect(screen.getByRole('button', { name: 'Heroes' })).toBeTruthy();
        expect(screen.queryByText('campaigns.templatePicker.soon')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'campaigns.templatePicker.tabs.community',
            })
        );
        expect(screen.getByText('campaigns.templatePicker.mine')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Мій шаблон' })).toBeTruthy();
        expect(screen.getByText('campaigns.templatePicker.soon')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Heroes' })).toBeNull();
    });

    it('обрана плитка має aria-pressed', () => {
        render(
            <TemplatePicker value={{ templateId: 'o1' }} onChange={vi.fn()} />
        );

        expect(
            screen
                .getByRole('button', { name: 'Heroes' })
                .getAttribute('aria-pressed')
        ).toBe('true');
    });
});
