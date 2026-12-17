// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GeneratorPanel } from '../GeneratorPanel';

import { useMapGenerator } from '@/lib/hooks/battle-maps/useMapGenerator';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));

const unplayable = vi.hoisted(() => ({ on: false }));

vi.mock('@/lib/utils/terrain/generate/battle', async (orig) => {
    const actual = await orig<typeof import('@/lib/utils/terrain/generate/battle')>();

    return {
        ...actual,
        generateBattleTerrain: (...args: Parameters<typeof actual.generateBattleTerrain>) => ({
            ...actual.generateBattleTerrain(...args),
            playable: !unplayable.on,
        }),
    };
});

afterEach(() => {
    cleanup();
    unplayable.on = false;
});

const key = (k: string) => `maps.generator.${k}`;

function Harness({
    fixedDims,
    initialDims,
    onAccept = vi.fn(),
    pending = false,
    onCancel = vi.fn(),
}: {
    fixedDims?: MapDims;
    initialDims?: MapDims;
    onAccept?: () => void;
    pending?: boolean;
    onCancel?: () => void;
}) {
    const generator = useMapGenerator({ fixedDims, initialDims });

    return (
        <GeneratorPanel
            generator={generator}
            accept={{ label: 'Go', pending, onAccept }}
            onCancel={onCancel}
        />
    );
}

const chip = (name: string) => screen.getByRole('button', { name: key(name) });

describe('GeneratorPanel', () => {
    it('blocks accept and explains when no playable map was found', () => {
        unplayable.on = true;

        const onAccept = vi.fn();

        render(<Harness onAccept={onAccept} />);

        expect(screen.getByRole('alert').textContent).toContain(key('issues.unplayable'));

        const accept = screen.getByRole('button', { name: 'Go' });

        expect((accept as HTMLButtonElement).disabled).toBe(true);
    });

    it('blocks accept with an error for a hex setup map', () => {
        const onAccept = vi.fn();

        render(
            <Harness
                initialDims={{ cols: 20, rows: 12, gridType: 'hex' }}
                onAccept={onAccept}
            />
        );

        expect(screen.getByRole('alert').textContent).toContain(
            key('issues.gridNotSquare')
        );

        const accept = screen.getByRole('button', { name: 'Go' });

        expect((accept as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(accept);
        expect(onAccept).not.toHaveBeenCalled();
    });

    it('keeps focus on a switch when its value is adjusted', () => {
        render(<Harness />);

        const road = screen.getByRole('switch', { name: key('road') });

        road.focus();
        fireEvent.click(chip('sites.village'));

        expect(screen.getByRole('switch', { name: key('road') })).toBe(road);
        expect(document.activeElement).toBe(road);
        expect(road.closest('[data-slot="switch-field"]')).toHaveClass(
            'motion-pop'
        );
    });

    it('keeps the status region in the tree while empty', () => {
        render(<Harness />);

        const status = screen.getByRole('status');

        expect(status).toBeEmptyDOMElement();
        expect(status.className).not.toMatch(/hidden/);
    });

    it('village chip is enabled for every biome', () => {
        render(<Harness />);

        for (const b of ['forest', 'meadow', 'swamp', 'snow']) {
            fireEvent.click(chip(`biomes.${b}`));

            expect(chip('sites.village')).toBeEnabled();
        }
    });

    it('shows a status line with what changed', () => {
        render(<Harness />);

        fireEvent.click(chip('sites.village'));

        const status = screen.getByRole('status');

        expect(status).toHaveTextContent(key('adjusted.road'));
        expect(status).toHaveTextContent(key('adjusted.biome'));
        expect(chip('sites.village')).toHaveAttribute('aria-pressed', 'true');
        expect(chip('biomes.meadow')).toHaveAttribute('aria-pressed', 'true');
    });

    it('status line disappears after the next change', () => {
        render(<Harness />);

        fireEvent.click(chip('sites.village'));
        fireEvent.click(chip('density.dense'));

        expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('calls onAccept once', () => {
        const onAccept = vi.fn();

        render(<Harness onAccept={onAccept} />);

        fireEvent.click(screen.getByRole('button', { name: 'Go' }));

        expect(onAccept).toHaveBeenCalledTimes(1);
    });

    it('disables accept and cancel while pending', () => {
        const onCancel = vi.fn();

        render(<Harness pending onCancel={onCancel} />);

        expect(screen.getByRole('button', { name: 'Go' })).toBeDisabled();
        expect(
            screen.getByRole('button', { name: key('cancel') })
        ).toBeDisabled();
    });

    it('cancels when idle', () => {
        const onCancel = vi.fn();

        render(<Harness onCancel={onCancel} />);

        fireEvent.click(screen.getByRole('button', { name: key('cancel') }));

        expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('keeps a back-to-tools button at the top', () => {
        const onCancel = vi.fn();

        render(<Harness onCancel={onCancel} />);

        fireEvent.click(screen.getByRole('button', { name: key('back') }));

        expect(onCancel).toHaveBeenCalledTimes(1);
    });
});
