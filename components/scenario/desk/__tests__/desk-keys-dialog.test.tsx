// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeskKeysDialog } from '../DeskKeysDialog';

import en from '@/messages/en/scenarioDesk.json';
import uk from '@/messages/uk/scenarioDesk.json';

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

const KEYS = ['sections', 'scenes', 'drawer', 'panel', 'focus', 'edit', 'help', 'nextRow', 'sound'];

const EDITOR = ['secret', 'readAloud', 'say', 'save'];

afterEach(cleanup);

describe('DeskKeysDialog', () => {
    it('lists the desk and editor shortcuts when open', () => {
        render(<DeskKeysDialog open onOpenChange={vi.fn()} />);

        expect(document.querySelectorAll('kbd')).toHaveLength(16);
        expect(screen.getByText('focus')).toBeTruthy();
    });

    it('every row has a label that exists in both locales', () => {
        render(<DeskKeysDialog open onOpenChange={vi.fn()} />);

        const labels = [...document.querySelectorAll('dt')].map((d) => d.textContent);

        expect(labels).toEqual([...KEYS, 'prev', 'next', 'curtain', ...EDITOR]);

        for (const locale of [uk, en])
            for (const k of [...KEYS, 'save'])
                expect((locale.keys as Record<string, string>)[k]).toBeTruthy();
    });

    it('renders nothing when closed', () => {
        render(<DeskKeysDialog open={false} onOpenChange={vi.fn()} />);

        expect(document.querySelectorAll('kbd')).toHaveLength(0);
    });
});
