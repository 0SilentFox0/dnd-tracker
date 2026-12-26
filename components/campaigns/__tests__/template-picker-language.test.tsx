// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TemplatePicker } from '@/components/campaigns/templates/TemplatePicker';
import { makeT } from '@/lib/i18n/test/mock-t';
import type { TemplateCard } from '@/types/campaign/campaigns';

const card = (id: string, locale: string | null): TemplateCard => ({
    id,
    name: 'SRD',
    description: null,
    visibility: 'official',
    counts: {},
    locale,
    templateKey: 'srd',
});

let official: TemplateCard[] = [];

let uiLocale = 'uk';

vi.mock('next-intl', async () => {
    return {
        useLocale: () => uiLocale,
        useTranslations: (ns: string) => makeT(ns),
    };
});

vi.mock('@/lib/hooks/campaigns', () => ({
    useTemplates: () => ({ data: { official, mine: [] } }),
    useBundleFilePicker: () => ({
        file: null,
        status: { error: null, success: null, isLoading: false },
        actions: {
            handleFileChange: vi.fn(),
            handleImport: vi.fn(),
            reset: vi.fn(),
        },
    }),
}));

const flag = (name: string) => screen.getByRole('button', { name });

describe('TemplatePicker: мова шаблону', () => {
    afterEach(() => {
        cleanup();
        uiLocale = 'uk';
    });

    const canonical = () => ({
        ...card('canonical', 'en'),
        kind: 'template',
        templateKey: 'srd-5.2',
        availableLocales: ['en', 'uk'],
    });

    it('emits the displayed default language, then preserves explicit selection across UI changes', () => {
        official = [canonical()];

        const onChange = vi.fn();

        const { rerender } = render(
            <TemplatePicker
                value={{ templateId: 'canonical' }}
                onChange={onChange}
            />
        );

        expect(onChange).toHaveBeenLastCalledWith({
            templateId: 'canonical',
            contentLocale: 'uk',
        });
        expect(flag('Українська').getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(flag('English'));
        expect(onChange).toHaveBeenLastCalledWith({
            templateId: 'canonical',
            contentLocale: 'en',
        });
        rerender(
            <TemplatePicker
                value={{ templateId: 'canonical', contentLocale: 'en' }}
                onChange={onChange}
            />
        );
        onChange.mockClear();
        uiLocale = 'en';
        rerender(
            <TemplatePicker
                value={{ templateId: 'canonical', contentLocale: 'en' }}
                onChange={onChange}
            />
        );
        expect(flag('English').getAttribute('aria-pressed')).toBe('true');
        expect(onChange).not.toHaveBeenCalled();
    });

    it('defaults unsupported interface languages to English and drops locale for non-canonical tiles', () => {
        uiLocale = 'pl';
        official = [
            canonical(),
            { ...card('other', 'uk'), templateKey: 'other-key' },
        ];

        const onChange = vi.fn();

        render(
            <TemplatePicker value={{ templateId: null }} onChange={onChange} />
        );

        const tiles = screen.getAllByRole('button', { name: /SRD/ });

        fireEvent.click(tiles[0]);
        expect(onChange).toHaveBeenLastCalledWith({
            templateId: 'canonical',
            contentLocale: 'en',
        });
        fireEvent.click(tiles[1]);
        expect(onChange).toHaveBeenLastCalledWith({ templateId: 'other' });
    });

    it('одна плитка на групу, прапор віддає id варіанта', () => {
        official = [card('en1', null), card('uk1', 'uk')];

        const onChange = vi.fn();

        render(
            <TemplatePicker value={{ templateId: 'uk1' }} onChange={onChange} />
        );

        expect(screen.getAllByRole('button', { name: 'SRD' })).toHaveLength(1);

        fireEvent.click(flag('English'));
        expect(onChange).toHaveBeenLastCalledWith({ templateId: 'en1' });
    });

    it('з одним варіантом прапорів немає', () => {
        official = [card('en1', null)];

        render(
            <TemplatePicker value={{ templateId: 'en1' }} onChange={vi.fn()} />
        );

        expect(screen.queryByRole('button', { name: 'English' })).toBeNull();
    });

    it('offers the content language for the canonical Grim', () => {
        official = [
            {
                ...card('grim', 'en'),
                kind: 'template',
                templateKey: 'grim-d100',
                availableLocales: ['en', 'uk'],
            },
        ];

        const onChange = vi.fn();

        render(
            <TemplatePicker
                value={{ templateId: 'grim', contentLocale: 'en' }}
                onChange={onChange}
            />
        );
        fireEvent.click(flag('Українська'));
        expect(onChange).toHaveBeenLastCalledWith({
            templateId: 'grim',
            contentLocale: 'uk',
        });
    });
});
