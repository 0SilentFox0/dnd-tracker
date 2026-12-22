// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeskKeysDialog } from '../DeskKeysDialog';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

afterEach(cleanup);

describe('DeskKeysDialog', () => {
    it('lists eight shortcuts when open', () => {
        render(<DeskKeysDialog open onOpenChange={vi.fn()} />);

        expect(document.querySelectorAll('kbd')).toHaveLength(8);
        expect(screen.getByText('focus')).toBeTruthy();
    });

    it('renders nothing when closed', () => {
        render(<DeskKeysDialog open={false} onOpenChange={vi.fn()} />);

        expect(document.querySelectorAll('kbd')).toHaveLength(0);
    });
});
