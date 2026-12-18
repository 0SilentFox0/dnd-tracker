// @vitest-environment happy-dom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { WorldTerrainEditor } from '../WorldTerrainEditor';

const seen = vi.hoisted(() => ({
    tools: [] as { id: string; hotkey: string }[],
    mount: {} as { coreTools?: string[]; initialTool?: string; extraTools?: unknown },
}));

vi.mock('@/components/terrain/editor/TerrainEditor', () => ({
    TerrainEditor: (props: { mount: { extraTools: { id: string; hotkey: string }[] } }) => {
        seen.tools = props.mount.extraTools;
        seen.mount = props.mount;

        return null;
    },
}));

describe('WorldTerrainEditor', () => {
    it('offers exactly the world tools with their hotkeys and no core tools', () => {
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

        expect(seen.tools.map((t) => [t.id, t.hotkey])).toEqual([
            ['world-shape', 'B'],
            ['world-ground', 'G'],
            ['world-water', 'W'],
            ['world-land-stamps', 'S'],
            ['world-sea-stamps', 'A'],
            ['world-erase', 'E'],
            ['world-fx', 'F'],
            ['label', 'T'],
            ['river', 'R'],
            ['road', 'D'],
        ]);
        expect(seen.mount.coreTools).toEqual([]);
        expect(seen.mount.initialTool).toBe('world-shape');
    });
});
