// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { History } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScenarioBar } from '@/components/scenario';
import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

afterEach(cleanup);

enableRealIntl();

describe('ScenarioBar', () => {
    it('назва, перемикач нотаток, дії, «☰ Розділи» лише коли передано toc', () => {
        const toggle = vi.fn();

        const onOpen = vi.fn();

        const { rerender } = render(
            <ScenarioBar
                title="Викрадення"
                notes={{ hidden: false, toggle }}
                actions={<button type="button">Редагувати</button>}
                menu={[{ label: 'Версії', icon: History, onSelect: vi.fn() }]}
            />
        );

        expect(screen.getByText('Викрадення')).toBeTruthy();
        expect(screen.queryByRole('button', { name: /Розділи/ })).toBeNull();
        fireEvent.click(
            screen.getByRole('button', { name: 'Сховати нотатки' })
        );
        expect(toggle).toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Редагувати' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Версії' })).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Ще' })).toBeNull();

        rerender(
            <ScenarioBar
                title="Викрадення"
                notes={{ hidden: true, toggle }}
                toc={{ onOpen }}
                menu={[]}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: /Розділи/ }));
        expect(onOpen).toHaveBeenCalled();
        expect(
            screen.getByRole('button', { name: 'Показати нотатки' })
        ).toBeTruthy();
    });

    it('стрілки на попередню/наступну сцену з підписом', () => {
        render(
            <ScenarioBar
                title="Б"
                notes={{ hidden: false, toggle: vi.fn() }}
                nav={{
                    prev: { href: '/a', title: 'А' },
                    next: { href: '/c', title: 'В' },
                }}
                menu={[]}
            />
        );

        expect(
            screen
                .getByRole('link', { name: /Попередня сцена: А/ })
                .getAttribute('href')
        ).toBe('/a');
        expect(
            screen
                .getByRole('link', { name: /Наступна сцена: В/ })
                .getAttribute('href')
        ).toBe('/c');
    });
});
