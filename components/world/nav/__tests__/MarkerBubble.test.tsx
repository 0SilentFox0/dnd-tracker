// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MarkerBubble } from '../MarkerBubble';

import { render } from '@/components/ui/__tests__/uk-intl';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const marker = {
    name: 'Таверна',
    description: 'Тепле місце',
    icon: 'camp',
    kind: 'point' as const,
    childMapId: null,
};

describe('MarkerBubble', () => {
    it('has no More button unless onMore is given', () => {
        render(<MarkerBubble marker={marker} actions={{ onClose: vi.fn() }} />);

        expect(screen.queryByLabelText('Докладніше')).toBeNull();
    });

    it('offers a plain Delete icon button for locations', () => {
        const onDelete = vi.fn();

        render(
            <MarkerBubble
                marker={marker}
                actions={{ onDelete, onClose: vi.fn() }}
            />
        );

        fireEvent.click(screen.getByLabelText('Видалити'));

        expect(onDelete).toHaveBeenCalled();
    });

    it('shows a badge and a delete icon button when asked', () => {
        const onDelete = vi.fn();

        render(
            <MarkerBubble
                marker={marker}
                badge="лише ДМ"
                deleteLabel="Видалити ворога"
                actions={{ onDelete, onClose: vi.fn() }}
            />
        );

        expect(screen.getByText('лише ДМ')).toBeTruthy();
        expect(screen.getByText('лише ДМ').className).toContain('mb-1');
        expect(screen.getByText('Таверна').className).not.toContain('truncate');
        expect(screen.getByText('Таверна').className).toContain('break-words');

        fireEvent.click(screen.getByLabelText('Видалити ворога'));

        expect(onDelete).toHaveBeenCalled();
    });

    it('desktop label shows the name and icon actions without the description', () => {
        const onMore = vi.fn();

        const onClose = vi.fn();

        render(<MarkerBubble marker={marker} actions={{ onMore, onClose }} />);

        expect(screen.getByText('Таверна')).toBeTruthy();
        expect(screen.queryByText('Тепле місце')).toBeNull();
        expect(screen.queryByLabelText('Відкрити карту')).toBeNull();

        fireEvent.click(screen.getByLabelText('Докладніше'));
        fireEvent.click(screen.getByLabelText('Закрити'));

        expect(onMore).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });

    it('Open is an icon button only with onOpenMap', () => {
        const onOpenMap = vi.fn();

        render(
            <MarkerBubble
                marker={marker}
                actions={{ onMore: vi.fn(), onClose: vi.fn(), onOpenMap }}
            />
        );
        fireEvent.click(screen.getByLabelText('Відкрити карту'));

        expect(onOpenMap).toHaveBeenCalled();
    });

    it('children replace the static title and description', () => {
        render(
            <MarkerBubble
                marker={marker}
                actions={{ onMore: vi.fn(), onClose: vi.fn() }}
            >
                <input aria-label="edit" />
            </MarkerBubble>
        );

        expect(screen.getByLabelText('edit')).toBeTruthy();
        expect(screen.queryByText('Тепле місце')).toBeNull();
    });

    it('embedded drops the name and the close button but keeps the description', () => {
        render(
            <MarkerBubble
                embedded
                marker={marker}
                actions={{ onMore: vi.fn(), onClose: vi.fn() }}
            />
        );

        expect(screen.queryByText(marker.name)).toBeNull();
        expect(screen.getByText('Тепле місце')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Закрити' })).toBeNull();
    });
});
