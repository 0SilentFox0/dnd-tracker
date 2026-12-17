// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { GeneratedThumbnail } from '../GeneratedThumbnail';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

afterEach(cleanup);

describe('GeneratedThumbnail', () => {
    it('renders an accessible canvas for the generated map', () => {
        const scene = emptyScene('battle', { w: 32, h: 32 }, 'color', 1, 'grass');

        render(<GeneratedThumbnail generated={{ scene, masks: createMaskSet(32, 32, 1), attempts: 1, playable: true }} />);

        expect(screen.getByRole('img', { name: 'terrain.battle.preview' })).toBeTruthy();
    });
});
