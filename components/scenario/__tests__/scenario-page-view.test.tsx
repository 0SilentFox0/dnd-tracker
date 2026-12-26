// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioPageView } from '@/components/scenario';
import { render } from '@/components/ui/__tests__/uk-intl';
import type { ScenarioPlay, SectionCollapse } from '@/lib/hooks/scenario';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { ScenarioPage, ScenarioRow } from '@/types/campaign/scenario';

afterEach(cleanup);

enableRealIntl();

const p = (text: string) => ({
    type: 'doc' as const,
    content: [
        {
            type: 'paragraph' as const,
            content: [{ type: 'text' as const, text }],
        },
    ],
});

const page = (kind: ScenarioPage['kind']): ScenarioPage => ({
    id: 'p1',
    kind,
    arc: null,
    title: 'Монастир Світла',
    subtitle: 'Сцена перша',
    status: 'ready',
    sortOrder: 0,
    characterId: null,
    version: 1,
    updatedAt: '',
    content: {
        legend: [{ kind: 'read', label: 'Читати вголос' }],
        sections: [
            {
                id: 's10',
                title: '1.0 Собор',
                played: false,
                revealedAt: null,
                rows: [
                    {
                        id: 'r1',
                        story: p('Дзвони'),
                        notes: p('Шрам не пояснюй'),
                    },
                ],
            },
        ],
    },
});

describe('ScenarioPageView', () => {
    it('нотатки згортаються кнопкою, лишаючись у DOM; порожні кнопки не мають', () => {
        const pg = page('scene');

        pg.content.sections[0].rows.push({
            id: 'r2',
            story: p('Тиша'),
            notes: { type: 'doc', content: [] },
        });

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" />
        );

        const toggles = screen.getAllByRole('button', {
            name: 'Нотатки ведучого',
        });

        expect(toggles).toHaveLength(1);

        const notes = container.querySelector('#notes-r1') as HTMLElement;

        expect(toggles[0].getAttribute('aria-controls')).toBe('notes-r1');
        expect(toggles[0].getAttribute('aria-expanded')).toBe('true');

        fireEvent.click(toggles[0]);
        expect(toggles[0].getAttribute('aria-expanded')).toBe('false');
        expect(notes.dataset.collapsed).toBe('true');
        expect(notes.textContent).toContain('Шрам не пояснюй');
    });

    const collapse = (
        over: Partial<SectionCollapse> = {}
    ): SectionCollapse => ({
        showPlayed: false,
        setShowPlayed: vi.fn(),
        isExpanded: () => false,
        expand: vi.fn(),
        ...over,
    });

    it('зіграний розділ згорнутий у рядок; клік розгортає; незіграний не згортається', () => {
        const pg = page('scene');

        pg.content.sections[0].played = true;
        pg.content.sections.push({
            id: 's11',
            title: '1.1 Далі',
            played: false,
            rows: [{ id: 'r2', story: p('Наступне'), notes: p('') }],
        });

        const c = collapse();

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" collapse={c} />
        );

        expect(
            container.querySelector('#sec-s10 .sb-rows')?.hasAttribute('data-collapsed')
        ).toBe(true);
        expect(
            container.querySelector('#sec-s11 .sb-rows')?.hasAttribute('data-collapsed')
        ).toBe(false);
        fireEvent.click(screen.getByRole('button', { name: /1\.0 Собор/ }));
        expect(c.expand).toHaveBeenCalledWith('s10');
    });

    it('a collapsed section stays printable: hidden by its own attribute, not `hidden`', () => {
        const pg = page('scene');

        pg.content.sections[0].played = true;

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" collapse={collapse()} />
        );

        const rows = container.querySelector('#sec-s10 .sb-rows') as HTMLElement;

        expect(rows.dataset.collapsed).toBe('true');
        expect(rows.hidden).toBe(false);

        const css = (file: string) =>
            readFileSync(`components/scenario/${file}`, 'utf8');

        expect(css('book/scenario-book.css')).toContain(
            '.scenario-book .sb-rows[data-collapsed] { display: none; }'
        );
        expect(css('desk/scenario-desk-print.css')).toMatch(
            /@media print \{[\s\S]*\.sb-rows\[data-collapsed\] \{ display: block; \}/
        );
    });

    it('tour anchors skip a collapsed section and hidden notes', () => {
        const pg = page('scene');

        pg.content.sections[0].played = true;
        pg.content.sections.push({
            id: 's11',
            title: '1.1 Далі',
            played: false,
            rows: [{ id: 'r2', story: p('Наступне'), notes: p('Тайна') }],
        });

        const view = () =>
            render(
                <ScenarioPageView
                    page={pg}
                    campaignId="c"
                    collapse={collapse()}
                />
            ).container;

        const anchor = (c: HTMLElement, name: string) =>
            c.querySelector(`[data-tour="scenario.${name}"]`);

        const shown = view();

        expect(anchor(shown, 'section')?.closest('section')?.id).toBe('sec-s11');
        expect(anchor(shown, 'notes')?.id).toBe('notes-r2');

        cleanup();
        localStorage.setItem(
            'scenario-reader-prefs',
            JSON.stringify({ size: 'M', notes: false })
        );

        expect(anchor(view(), 'notes')).toBeNull();

        localStorage.clear();
    });

    it('section nav sits in the active section head with a number and prev/next', () => {
        const pg = page('scene');

        pg.content.sections.push({
            id: 's11',
            title: '1.1 Далі',
            played: false,
            rows: [{ id: 'r2', story: p('Наступне'), notes: p('') }],
        });

        const c = collapse({ isExpanded: () => true });

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" sceneOrder={5} collapse={c} activeSection={pg.content.sections.at(-1)?.id} />
        );

        const nav = container.querySelectorAll('.sd-secnav');

        expect(nav).toHaveLength(1);
        // the page owns the scroll spy and passes the section down
        expect(nav[0].textContent).toContain('5.2 / 5.2');
        expect(
            (
                screen.getByRole('button', {
                    name: 'Наступний розділ',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
        fireEvent.click(
            screen.getByRole('button', { name: 'Попередній розділ' })
        );
        expect(c.expand).toHaveBeenCalledWith('s10');
    });

    it('a single section has no section nav', () => {
        const { container } = render(
            <ScenarioPageView page={page('scene')} campaignId="c" sceneOrder={1} />
        );

        expect(container.querySelector('.sd-secnav')).toBeNull();
    });

    it('розгорнутий через collapse зіграний розділ показує рядки', () => {
        const pg = page('scene');

        pg.content.sections[0].played = true;

        const { container } = render(
            <ScenarioPageView
                page={pg}
                campaignId="c"
                collapse={collapse({ isExpanded: () => true })}
            />
        );

        expect(
            container.querySelector('#sec-s10 .sb-rows')?.hasAttribute('data-collapsed')
        ).toBe(false);
        expect(
            container.querySelector('#sec-s10 .sb-sec-collapsed')
        ).toBeNull();
    });

    it('герой: глава з revealedAt згортається', () => {
        const pg = page('hero');

        pg.content.sections[0].revealedAt = '2026-10-21';

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" collapse={collapse()} />
        );

        expect(
            container.querySelector('#sec-s10 .sb-rows')?.hasAttribute('data-collapsed')
        ).toBe(true);
    });

    it('без collapse зігране не згортається', () => {
        const pg = page('scene');

        pg.content.sections[0].played = true;

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" />
        );

        expect(
            container.querySelector('#sec-s10 .sb-rows')?.hasAttribute('data-collapsed')
        ).toBe(false);
    });

    it('заголовок розділу з іконкою за типом і ручною іконкою', () => {
        const pg = page('scene');

        pg.content.sections.push({
            id: 's11',
            title: '1.1 Бій',
            played: false,
            rows: [{ id: 'r2', story: p('x'), notes: p(''), battleId: 'b1' }],
        });
        pg.content.sections.push({
            id: 's12',
            title: '1.2 Привал',
            played: false,
            icon: 'rest',
            rows: [],
        });

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" />
        );

        expect(
            container
                .querySelector('#sec-s10 [data-section-icon]')
                ?.getAttribute('data-section-icon')
        ).toBe('scene');
        expect(
            container
                .querySelector('#sec-s11 [data-section-icon]')
                ?.getAttribute('data-section-icon')
        ).toBe('battle');
        expect(
            container
                .querySelector('#sec-s12 [data-section-icon]')
                ?.getAttribute('data-section-icon')
        ).toBe('rest');
        expect(container.querySelector('#sec-s10 h2')?.textContent).toBe(
            '1.0 Собор'
        );
    });

    it('бейдж розділу: номер сцени.розділу, лише для сцен із номером', () => {
        const pg = page('scene');

        pg.content.sections.push({
            id: 's11',
            title: '1.1 Далі',
            played: false,
            rows: [],
        });

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" sceneOrder={5} />
        );

        expect(container.querySelector('#sec-s10 .sd-badge')?.textContent).toBe(
            '5.1'
        );
        expect(container.querySelector('#sec-s11 .sd-badge')?.textContent).toBe(
            '5.2'
        );
        expect(container.querySelector('#sec-s10 .sd-divider')).not.toBeNull();
        cleanup();

        const hero = render(
            <ScenarioPageView page={page('hero')} campaignId="c" />
        );

        expect(hero.container.querySelector('.sd-badge')?.textContent).toBe('');
    });

    it('секрет має title і клас sd-secret; читати вголос має мітку', () => {
        const pg = page('scene');

        pg.content.sections[0].rows[0].story = {
            type: 'doc',
            content: [
                {
                    type: 'readAloud',
                    content: [
                        {
                            type: 'paragraph',
                            content: [
                                { type: 'text', text: 'Тиша' },
                                {
                                    type: 'text',
                                    text: ' таємниця',
                                    marks: [{ type: 'secret' }],
                                },
                            ],
                        },
                    ],
                },
            ],
        };

        const { container } = render(
            <ScenarioPageView page={pg} campaignId="c" />
        );

        const secret = container.querySelector('.sd-secret');

        expect(secret?.getAttribute('title')).toBeTruthy();
        expect(
            container.querySelector('.sd-read-label')?.textContent
        ).toContain('Читати вголос');
    });

    it('заголовок, легенда, розділ з якорем, story і notes', () => {
        const { container } = render(
            <ScenarioPageView page={page('scene')} campaignId="c" />
        );

        expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
        expect(screen.getByText('Читати вголос')).toBeTruthy();
        expect(
            container.querySelector('section#sec-s10 h2')?.textContent
        ).toContain('1.0 Собор');
        expect(container.querySelector('.row .story')?.textContent).toBe(
            'Дзвони'
        );
        expect(container.querySelector('.row div.notes')?.textContent).toBe(
            'Шрам не пояснюй'
        );
    });

    it('кнопка «Зіграно» на сцені; «Відкрити гравцеві» на героєві', () => {
        const onPlayed = vi.fn();

        const onRevealed = vi.fn();

        const { rerender } = render(
            <ScenarioPageView
                page={page('scene')}
                campaignId="c"
                progress={{ onPlayed, onRevealed, pending: false }}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: /Зіграно/ }));
        expect(onPlayed).toHaveBeenCalledWith('s10', true);

        rerender(
            <ScenarioPageView
                page={page('hero')}
                campaignId="c"
                progress={{ onPlayed, onRevealed, pending: false }}
            />
        );
        fireEvent.click(
            screen.getByRole('button', { name: /Відкрити гравцеві/ })
        );
        expect(onRevealed).toHaveBeenCalledWith('s10', true);
    });

    it('глава, відкрита зіграним розділом, показує «Відкрито (після розділу)»', () => {
        const hero = page('hero');

        hero.content.sections[0].reveal = {
            mode: 'afterSection',
            pageId: 'sc1',
            sectionId: 'x1',
        };

        const onRevealed = vi.fn();

        render(
            <ScenarioPageView
                page={hero}
                campaignId="c"
                progress={{
                    onPlayed: vi.fn(),
                    onRevealed,
                    pending: false,
                    played: (p, s) => p === 'sc1' && s === 'x1',
                }}
            />
        );

        fireEvent.click(
            screen.getByRole('button', { name: '✓ Відкрито (після розділу)' })
        );
        expect(onRevealed).toHaveBeenCalledWith('s10', true);
    });
});

describe('ScenarioPageView — режим гри', () => {
    const mention = {
        type: 'doc' as const,
        content: [
            {
                type: 'paragraph' as const,
                content: [
                    {
                        type: 'mention' as const,
                        attrs: { type: 'unit', id: 'u1', label: 'Вовк' },
                    },
                ],
            },
        ],
    };

    const pageWith = (rows: ScenarioRow[]): ScenarioPage => ({
        ...page('scene'),
        content: {
            legend: [],
            sections: [{ id: 's1', title: 'Розділ', played: false, rows }],
        },
    });

    const play = (over: Partial<ScenarioPlay> = {}): ScenarioPlay =>
        ({
            lookup: {
                decks: new Map([
                    ['d1', [{ id: 'slide-a', imageUrl: 'https://x/a.webp' }]],
                ]),
                battles: new Map([
                    ['b1', { id: 'b1', name: 'Засідка', status: 'prepared' }],
                    ['b3', { id: 'b3', name: 'Старий', status: 'completed' }],
                ]),
                show: null,
            },
            showSlide: vi.fn(),
            showMarker: vi.fn(),
            runBattle: vi.fn(),
            pending: false,
            control: { send: vi.fn(), pending: false },
            ...over,
        }) as ScenarioPlay;

    it('клік по рядку зі слайдом — showSlide; по згадці — ні', () => {
        const pl = play();

        const row = {
            id: 'r1',
            story: mention,
            notes: p(''),
            slide: { deckId: 'd1', slideId: 'slide-a' },
        };

        render(
            <ScenarioPageView page={pageWith([row])} campaignId="c" play={pl} />
        );

        fireEvent.click(screen.getByText('Вовк'));
        expect(pl.showSlide).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Показати слайд' }));
        expect(pl.showSlide).toHaveBeenCalledWith(row);
    });

    it('подвійний клік по тілу рядка — showSlide; одинарний і по кнопці — ні', () => {
        const pl = play();

        const row = {
            id: 'r1',
            story: p("Дзвони б'ють"),
            notes: p(''),
            slide: { deckId: 'd1', slideId: 'slide-a' },
        };

        render(
            <ScenarioPageView page={pageWith([row])} campaignId="c" play={pl} />
        );

        fireEvent.click(screen.getByText("Дзвони б'ють"));
        expect(pl.showSlide).not.toHaveBeenCalled();

        fireEvent.doubleClick(screen.getByText("Дзвони б'ють"));
        expect(pl.showSlide).toHaveBeenCalledWith(row);

        fireEvent.doubleClick(
            screen.getByRole('button', { name: 'Показати слайд' })
        );
        expect(pl.showSlide).toHaveBeenCalledTimes(1);
    });

    it("прив'язки стоять перед текстом рядка: мініатюра і назва слайда, статус бою", () => {
        const pl = play();

        const { container } = render(
            <ScenarioPageView
                page={pageWith([
                    {
                        id: 'r1',
                        story: p('Текст рядка'),
                        notes: p(''),
                        slide: { deckId: 'd1', slideId: 'slide-a' },
                        battleId: 'b1',
                    },
                ])}
                campaignId="c"
                play={pl}
            />
        );

        const story = container.querySelector('.story');

        expect(story?.firstElementChild?.classList.contains('sb-play')).toBe(
            true
        );
        expect(screen.getByText('Слайд')).toBeTruthy();
        expect(screen.getByText(/підготовлений/)).toBeTruthy();
    });

    it('слайд на екрані — «На екрані» замість кнопки; під заглушкою — знову кнопка', () => {
        const base = play();

        const shown = {
            deckId: 'd1',
            deckTitle: 'Ліс',
            slide: { id: 'slide-a', imageUrl: 'https://x/a.webp' },
            nextImageUrl: null,
            audio: null,
            seq: 1,
        };

        const row = {
            id: 'r1',
            story: p('Текст'),
            notes: p(''),
            slide: { deckId: 'd1', slideId: 'slide-a' },
        };

        const { unmount } = render(
            <ScenarioPageView
                page={pageWith([row])}
                campaignId="c"
                play={play({
                    lookup: { ...base.lookup, show: shown },
                } as never)}
            />
        );

        expect(screen.getByText('● На екрані')).toBeTruthy();
        unmount();

        render(
            <ScenarioPageView
                page={pageWith([row])}
                campaignId="c"
                play={play({
                    lookup: {
                        ...base.lookup,
                        show: { ...shown, curtain: true },
                    },
                } as never)}
            />
        );
        expect(
            screen.getByRole('button', { name: 'Показати слайд' })
        ).toBeTruthy();
    });

    it('активний рядок має is-current', () => {
        const base = play();

        const pl = play({
            lookup: {
                ...base.lookup,
                show: {
                    deckId: 'd1',
                    deckTitle: 'Ліс',
                    slide: { id: 'slide-a', imageUrl: 'https://x/a.webp' },
                    nextImageUrl: null,
                    audio: null,
                    seq: 1,
                },
            } as never,
        });

        const { container } = render(
            <ScenarioPageView
                page={pageWith([
                    {
                        id: 'r1',
                        story: p('Текст'),
                        notes: p(''),
                        slide: { deckId: 'd1', slideId: 'slide-a' },
                    },
                ])}
                campaignId="c"
                play={pl}
            />
        );

        expect(container.querySelector('.row.is-current')).toBeTruthy();
    });

    it('кнопки бою за статусом; завершений — неактивна', () => {
        const pl = play();

        render(
            <ScenarioPageView
                page={pageWith([
                    { id: 'r1', story: p('А'), notes: p(''), battleId: 'b1' },
                    { id: 'r2', story: p('Б'), notes: p(''), battleId: 'b3' },
                ])}
                campaignId="c"
                play={pl}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Почати бій' }));
        expect(pl.runBattle).toHaveBeenCalled();
        expect(
            (
                screen.getByRole('button', {
                    name: 'Бій завершено',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });

    it('висяче посилання — «недоступно», без кнопки', () => {
        const base = play();

        render(
            <ScenarioPageView
                page={pageWith([
                    {
                        id: 'r1',
                        story: p('А'),
                        notes: p(''),
                        slide: { deckId: 'gone', slideId: 'x' },
                    },
                ])}
                campaignId="c"
                play={play({
                    lookup: {
                        ...base.lookup,
                        decks: new Map([['gone', null]]),
                    },
                })}
            />
        );

        expect(screen.getByText('Слайд недоступний')).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: 'Показати слайд' })
        ).toBeNull();
    });
});
