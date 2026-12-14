// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GeneratorPanel } from '../GeneratorPanel';

import { useMapGenerator } from '@/lib/hooks/battle-maps';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';

vi.mock('next-intl', () => ({
    useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));
vi.mock('@/components/onboarding/OnboardingHint', () => ({
    OnboardingHint: () => null,
}));

afterEach(cleanup);

const key = (k: string) => `maps.generator.${k}`;

function Harness({
    fixedDims,
    onAccept = vi.fn(),
    pending = false,
    onCancel = vi.fn(),
}: {
    fixedDims?: MapDims;
    onAccept?: () => void;
    pending?: boolean;
    onCancel?: () => void;
}) {
    const generator = useMapGenerator({ fixedDims });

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
    it('enables the village chip by biome only and switches the road on when picked', () => {
        render(<Harness />);

        expect(chip('sites.village')).toBeDisabled();

        fireEvent.click(chip('biomes.meadow'));

        expect(chip('sites.village')).toBeEnabled();

        const road = screen.getByRole('switch', { name: key('road') });

        expect(road).not.toBeChecked();

        fireEvent.click(chip('sites.village'));

        expect(chip('sites.village')).toHaveAttribute('aria-pressed', 'true');
        expect(road).toBeChecked();
    });

    it('groups the chips under their label', () => {
        render(<Harness />);

        const group = screen.getByRole('group', { name: key('labels.biome') });

        expect(
            within(group).getByRole('button', { name: key('biomes.swamp') })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('group', { name: key('labels.site') })
        ).toBeInTheDocument();
        expect(
            screen.getByRole('group', { name: key('density.label') })
        ).toBeInTheDocument();
    });

    it('selects a biome chip', () => {
        render(<Harness />);

        fireEvent.click(chip('biomes.swamp'));

        expect(chip('biomes.swamp')).toHaveAttribute('aria-pressed', 'true');
        expect(chip('biomes.forest')).toHaveAttribute('aria-pressed', 'false');
    });

    it('resets a chosen village when the road is switched off', () => {
        render(<Harness />);

        fireEvent.click(chip('biomes.meadow'));
        fireEvent.click(screen.getByRole('switch', { name: key('road') }));
        fireEvent.click(chip('sites.village'));

        expect(chip('sites.village')).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(screen.getByRole('switch', { name: key('road') }));

        expect(chip('sites.none')).toHaveAttribute('aria-pressed', 'true');
    });

    it('regenerates with a new seed', () => {
        vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValue(0.7);

        render(<Harness />);

        const seed = screen.getByLabelText(key('seed')) as HTMLInputElement;

        const before = seed.value;

        fireEvent.click(
            screen.getByRole('button', { name: key('regenerate') })
        );

        expect(
            (screen.getByLabelText(key('seed')) as HTMLInputElement).value
        ).not.toBe(before);
    });

    it('hides the size fields when the size is fixed', () => {
        render(
            <Harness fixedDims={{ cols: 20, rows: 20, gridType: 'square' }} />
        );

        expect(screen.queryByLabelText(key('cols'))).toBeNull();
    });

    it('shows the size fields when the size is free', () => {
        render(<Harness />);

        expect(screen.getByLabelText(key('cols'))).toBeInTheDocument();
        expect(screen.getByLabelText(key('rows'))).toBeInTheDocument();
    });

    it('reports an issue and disables accept without a scene', () => {
        render(<Harness fixedDims={{ cols: 20, rows: 20, gridType: 'hex' }} />);

        expect(screen.getByRole('alert')).toHaveTextContent(
            key('issues.gridNotSquare')
        );
        expect(screen.getByRole('button', { name: 'Go' })).toBeDisabled();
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

    it('links the disabled village chip to its visible reason', () => {
        render(<Harness />);

        const village = chip('sites.village');

        const hint = document.getElementById(
            village.getAttribute('aria-describedby') ?? ''
        );

        expect(hint).toHaveTextContent(key('villageHint'));
    });

    it('keeps a back-to-tools button at the top', () => {
        const onCancel = vi.fn();

        render(<Harness onCancel={onCancel} />);

        fireEvent.click(screen.getByRole('button', { name: key('back') }));

        expect(onCancel).toHaveBeenCalledTimes(1);
    });
});
