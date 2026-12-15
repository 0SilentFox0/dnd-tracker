// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { Shield } from 'lucide-react';
import { afterEach, describe, expect, it } from 'vitest';

import { DockCell } from '../DockCell';

import { render } from '@/lib/i18n/test/render-uk';

describe('DockCell', () => {
    afterEach(cleanup);

    it('ready: no spent text, full counter', () => {
        const { container } = render(
            <DockCell
                icon={Shield}
                label="Дія"
                spent={false}
                spentLabel="використано"
            />
        );

        expect(
            container.querySelector('[data-state="ready"]')
        ).not.toBeNull();
        expect(screen.queryByText('використано')).toBeNull();
        expect(container.textContent).toContain('1 / 1');
    });

    it('spent: grey state with a text label, not colour only', () => {
        const { container } = render(
            <DockCell icon={Shield} label="Дія" spent spentLabel="використано" />
        );

        expect(container.querySelector('[data-state="spent"]')).not.toBeNull();
        expect(screen.getByText('використано')).toBeTruthy();
        expect(screen.getByText('Дія')).toBeTruthy();
        expect(container.textContent).toContain('0 / 1');
    });
});
