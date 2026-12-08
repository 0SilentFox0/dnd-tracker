// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { Zap } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { IconStatRow } from '../IconStatRow';

describe('IconStatRow', () => {
    it('renders label and value of each item', () => {
        render(
            <IconStatRow
                items={[
                    { icon: Zap, value: '+2', label: 'Initiative' },
                    { icon: Zap, value: '1/4', label: 'CR', tone: 'accent' },
                ]}
            />
        );
        expect(screen.getByText('Initiative')).toBeTruthy();
        expect(screen.getByText('+2')).toBeTruthy();
        expect(screen.getByText('1/4').className).toContain('text-hud-accent-fg');
    });
});
