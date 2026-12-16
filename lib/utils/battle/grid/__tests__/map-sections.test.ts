import { describe, expect, it } from 'vitest';

import {
    battleMapSections,
    sectionOfTool,
} from '@/lib/utils/battle/grid/map-sections';

const base = {
    touch: false,
    hidesTerrain: false,
    hasModes: false,
    hasMotion: false,
    modeActive: false,
};

const find = (f: typeof base, id: string) =>
    battleMapSections(f).find((s) => s.id === id);

describe('battleMapSections', () => {
    it('enables core sections and hides mode by default', () => {
        const list = battleMapSections(base);

        expect(find(base, 'mode')?.status).toBe('hidden');
        expect(
            list
                .filter((s) => s.id !== 'mode')
                .every((s) => s.status === 'enabled')
        ).toBe(true);
    });

    it('has no motion section', () => {
        expect(battleMapSections(base).map((s) => s.id)).not.toContain(
            'motion'
        );
    });

    it('disables edges on touch but keeps cells', () => {
        const f = { ...base, touch: true };

        expect(find(f, 'edges')).toMatchObject({
            status: 'disabled',
            reason: 'edgesDesktopOnly',
        });
        expect(find(f, 'cells')?.status).toBe('enabled');
    });

    it('disables cells and edges when the mode hides terrain, ahead of touch', () => {
        const f = { ...base, touch: true, hidesTerrain: true };

        expect(find(f, 'cells')).toMatchObject({
            status: 'disabled',
            reason: 'edgesDisabledMode',
        });
        expect(find(f, 'edges')).toMatchObject({
            status: 'disabled',
            reason: 'edgesDisabledMode',
        });
    });

    it('enables mode when available', () => {
        expect(find({ ...base, hasModes: true }, 'mode')?.status).toBe(
            'enabled'
        );
    });
});

describe('section list', () => {
    it('has no calibration section; grid absorbs it', () => {
        const ids = battleMapSections(base).map((s) => s.id);

        expect(ids).not.toContain('calibration');
        expect(ids).toContain('grid');
    });
});

describe('look section', () => {
    it('is enabled by default and hidden while a map mode is active', () => {
        expect(find(base, 'look')?.status).toBe('enabled');
        expect(find({ ...base, modeActive: true }, 'look')?.status).toBe(
            'hidden'
        );
    });

    it('stays enabled in a mode when motion is available', () => {
        expect(
            find({ ...base, modeActive: true, hasMotion: true }, 'look')?.status
        ).toBe('enabled');
    });

    it('is hidden in a mode without motion', () => {
        expect(
            find({ ...base, modeActive: true, hasMotion: false }, 'look')
                ?.status
        ).toBe('hidden');
    });
});

describe('sectionOfTool', () => {
    it('maps tools to their section', () => {
        expect(sectionOfTool('edge-door')).toBe('edges');
        expect(sectionOfTool('hazard')).toBe('cells');
    });
});
