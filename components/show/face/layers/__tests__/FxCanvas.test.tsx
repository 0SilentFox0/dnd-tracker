// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { FxCanvas } from '../FxCanvas';

afterEach(cleanup);

describe('FxCanvas', () => {
    it('renders one non-interactive canvas', () => {
        const { container } = render(
            <FxCanvas
                effects={[{ id: 'a', kind: 'fog', intensity: 1 }]}
                view={{ mode: 'frame', density: 1 }}
            />
        );

        const c = container.querySelectorAll('canvas[data-slide-fx]');

        expect(c).toHaveLength(1);
        expect(c[0].className).toContain('pointer-events-none');
    });
});
