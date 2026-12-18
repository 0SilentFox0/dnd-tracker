// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { WorldTerrainEditor } from '../WorldTerrainEditor';

const seen = vi.hoisted(() => ({ tools: [] as { id: string }[] }));

vi.mock('@/components/terrain/editor/TerrainEditor', () => ({
    TerrainEditor: (props: { mount: { extraTools: { id: string }[] } }) => {
        seen.tools = props.mount.extraTools;

        return null;
    },
}));

describe('WorldTerrainEditor', () => {
    it('offers the channel brush, river and road (no label or fx until they render)', () => {
        const flow = {
            size: { w: 4096, h: 3072 },
            busy: false,
            dialog: { open: false },
            editorProps: {
                key: 1,
                owner: undefined,
                mode: 'world',
                initialScene: {},
                initialMasks: {},
                mount: {},
                onClose: vi.fn(),
            },
        };

        render(<WorldTerrainEditor flow={flow as never} GenerateDialog={() => null} />);

        expect(seen.tools.map((t) => t.id)).toEqual(['world-brush', 'river', 'road']);
    });
});
