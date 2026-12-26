// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ScenarioRichText } from '@/components/scenario';
import type { RichDoc } from '@/types/campaign/scenario';

afterEach(cleanup);

const doc: RichDoc = {
    type: 'doc',
    content: [
        {
            type: 'heading',
            attrs: { level: 3 },
            content: [{ type: 'text', text: 'Прорив' }],
        },
        {
            type: 'readAloud',
            content: [
                {
                    type: 'paragraph',
                    content: [{ type: 'text', text: 'Дзвони обриваються' }],
                },
            ],
        },
        { type: 'say', content: [{ type: 'text', text: '«Я повернуся»' }] },
        {
            type: 'callout',
            attrs: {
                kind: 'choice',
                tag: 'Вибір Годрика',
                onclick: 'alert(1)',
            },
            content: [
                {
                    type: 'paragraph',
                    content: [
                        { type: 'token', attrs: { color: 'green' } },
                        {
                            type: 'text',
                            text: 'Іде',
                            marks: [{ type: 'bold' }],
                        },
                        {
                            type: 'text',
                            text: ' таємно',
                            marks: [{ type: 'secret' }],
                        },
                    ],
                },
            ],
        },
        {
            type: 'paragraph',
            content: [
                {
                    type: 'mention',
                    attrs: { type: 'unit', id: 'u1', label: 'Біс' },
                },
                { type: 'text', text: '<script>x</script>' },
            ],
        },
        {
            type: 'table',
            content: [
                {
                    type: 'tableRow',
                    content: [
                        {
                            type: 'tableCell',
                            content: [
                                {
                                    type: 'paragraph',
                                    content: [{ type: 'text', text: '1.0' }],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
};

describe('ScenarioRichText', () => {
    it('класи як в артефакті', () => {
        const { container } = render(
            <ScenarioRichText doc={doc} campaignId="c" linkMentions ornate />
        );

        expect(container.querySelector('h3')?.textContent).toBe('Прорив');
        expect(container.querySelector('.read p')?.textContent).toBe(
            'Дзвони обриваються'
        );
        expect(container.querySelector('p.say')?.textContent).toBe(
            '«Я повернуся»'
        );
        expect(
            container.querySelector('.sd-block-choice .tag')?.textContent
        ).toBe('Вибір Годрика');
        expect(container.querySelector('.sd-block-choice .g')).not.toBeNull();
        expect(
            container.querySelector('.sd-block-choice strong')?.textContent
        ).toBe('Іде');
        expect(container.querySelector('.sd-secret')?.textContent).toBe(
            ' таємно'
        );
        expect(container.querySelector('table td')?.textContent).toBe('1.0');
    });

    it('читати вголос: буквиця в рамці, мітка лише з labels', () => {
        const { container } = render(
            <ScenarioRichText
                doc={doc}
                campaignId="c"
                ornate
                labels={{ readAloud: 'Читати вголос', secret: 'Секрет' }}
            />
        );

        expect(container.querySelector('.read .sd-cap')?.textContent).toBe('Д');
        expect(container.querySelector('.read .sd-cap svg')).not.toBeNull();
        expect(container.querySelector('.read p')?.textContent).toBe(
            'Дзвони обриваються'
        );
        expect(container.querySelector('.sd-read-label')?.textContent).toBe(
            '◆Читати вголос'
        );
        expect(
            container.querySelector('.sd-secret')?.getAttribute('title')
        ).toBe('Секрет');
        expect(container.querySelector('.sd-secret svg')).not.toBeNull();
        cleanup();
        expect(
            render(
                <ScenarioRichText doc={doc} campaignId="c" ornate />
            ).container.querySelector('.sd-read-label')
        ).toBeNull();
    });

    it('згадка — посилання на сутність; текст екрановано; сторонні attrs ігноруються', () => {
        const { container } = render(
            <ScenarioRichText doc={doc} campaignId="c" linkMentions />
        );

        expect(
            screen.getByRole('link', { name: /Біс/ }).getAttribute('href')
        ).toBe('/campaigns/c/dm/units/u1');
        expect(container.querySelector('script')).toBeNull();
        expect(container.innerHTML).not.toContain('onclick');
    });

    it('згадка знайомства веде на таб знайомств з ?focus', () => {
        const acq = {
            type: 'doc',
            content: [
                {
                    type: 'paragraph',
                    content: [
                        {
                            type: 'mention',
                            attrs: {
                                type: 'acquaintance',
                                id: 'a1',
                                label: 'Ярема',
                            },
                        },
                    ],
                },
            ],
        };

        render(
            <ScenarioRichText doc={acq as never} campaignId="c" linkMentions />
        );

        expect(
            screen.getByRole('link', { name: /Ярема/ }).getAttribute('href')
        ).toBe('/campaigns/c/acquaintances?focus=a1');
    });

    it('без linkMentions згадка — простий текст', () => {
        render(<ScenarioRichText doc={doc} campaignId="c" />);
        expect(screen.queryByRole('link')).toBeNull();
        expect(screen.getByText('Біс')).toBeTruthy();
    });

    describe('image', () => {
        const withSrc: RichDoc = {
            type: 'doc',
            content: [
                {
                    type: 'image',
                    attrs: {
                        mediaId: 'a'.repeat(24),
                        src: 'https://p.supabase.co/storage/v1/object/public/b/x.webp',
                        alt: 'Мапа',
                        caption: 'Підпис',
                    },
                },
            ],
        };

        const noSrc: RichDoc = {
            type: 'doc',
            content: [{ type: 'image', attrs: { mediaId: 'a'.repeat(24) } }],
        };

        it('із src — figure з зображенням і підписом', () => {
            const { container } = render(
                <ScenarioRichText doc={withSrc} campaignId="c" />
            );

            expect(
                container.querySelector('figure img')?.getAttribute('alt')
            ).toBe('Мапа');
            expect(container.querySelector('figcaption')?.textContent).toBe(
                'Підпис'
            );
        });

        it('без src — нічого для гравця, плейсхолдер для ДМ', () => {
            expect(
                render(<ScenarioRichText doc={noSrc} campaignId="c" />)
                    .container.innerHTML
            ).toBe('');
            cleanup();
            expect(
                render(
                    <ScenarioRichText
                        doc={noSrc}
                        campaignId="c"
                        missingMediaLabel="scenario.image.missing"
                    />
                ).container.textContent
            ).toBe('scenario.image.missing');
        });
    });

    it('one lock per contiguous secret run', () => {
        const m = [{ type: 'secret' as const }];

        const { container } = render(
            <ScenarioRichText
                campaignId="c"
                ornate
                doc={{
                    type: 'doc',
                    content: [
                        {
                            type: 'paragraph',
                            content: [
                                { type: 'text', text: 'a ', marks: m },
                                { type: 'mention', attrs: { label: 'X' }, marks: m },
                                { type: 'text', text: ' b', marks: m },
                                { type: 'text', text: ' open' },
                                { type: 'text', text: ' c', marks: m },
                            ],
                        },
                    ],
                }}
            />
        );

        expect(container.querySelectorAll('.sd-secret')).toHaveLength(4);
        expect(container.querySelectorAll('.sd-secret svg')).toHaveLength(2);
    });

    it('without ornate the legacy markup is kept', () => {
        const { container } = render(
            <ScenarioRichText
                doc={doc}
                campaignId="c"
                labels={{ readAloud: 'Читати вголос', secret: 'Секрет' }}
            />
        );

        expect(container.querySelector('.sd-cap')).toBeNull();
        expect(container.querySelector('.sd-read-label')).toBeNull();
        expect(container.querySelector('[class*="sd-block"]')).toBeNull();
        expect(container.querySelector('.sd-secret')).toBeNull();
        expect(container.querySelector('.secret svg')).toBeNull();
        expect(container.querySelector('.secret')?.textContent).toBe(
            ' таємно'
        );
    });

    it('ornate secret keeps the .secret class', () => {
        const { container } = render(
            <ScenarioRichText doc={doc} campaignId="c" ornate />
        );

        expect(container.querySelector('.secret.sd-secret')).not.toBeNull();
    });
});
