// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const editor = vi.hoisted(() => vi.fn((_props: unknown) => null));

vi.mock('@/components/terrain/editor/TerrainEditor', () => ({ TerrainEditor: editor }));
vi.mock('../GenerateLocationDialog', () => ({ GenerateLocationDialog: () => null }));

import { SettlementEditor } from '../SettlementEditor';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

afterEach(cleanup);

describe('SettlementEditor', () => {
    const flow = {
        size: { w: 4096, h: 2926 },
        busy: false,
        dialog: {},
        editorProps: {
            key: 1,
            owner: undefined,
            mode: 'location',
            initialScene: emptyLocationScene({ w: 4096, h: 2926 }, 1),
            initialMasks: createMaskSet(4, 4, 1),
            mount: { startDirty: true },
            onClose: vi.fn(),
        },
    };

    it('mounts the shared editor in location mode with the ground brush (G), Build and Demolish but no core eraser or stamps', () => {
        render(<SettlementEditor flow={flow as never} />);

        const props = editor.mock.calls[0][0] as { mode: string; mount: { coreTools: string[]; coreHotkeys: { material: string }; stylePanel: unknown; toolbarExtras?: unknown; extraTools: { id: string }[]; initialTool: string; startDirty: boolean; onKey: unknown } };

        expect(props.mode).toBe('location');
        expect(props.mount.coreTools).toEqual(['material']);
        expect(props.mount.coreHotkeys.material).toBe('G');
        expect(props.mount.stylePanel).toBeTypeOf('function');
        expect(props.mount.toolbarExtras).toBeUndefined();
        expect(props.mount.extraTools.map((t) => t.id)).toEqual(['settlement-place', 'settlement-erase']);
        expect(props.mount.initialTool).toBe('settlement-place');
        expect(props.mount.onKey).toBeTypeOf('function');
        expect(props.mount.startDirty).toBe(true);
    });

    it('renders no editor before a session starts', () => {
        editor.mockClear();
        render(<SettlementEditor flow={{ ...flow, editorProps: null } as never} />);
        expect(editor).not.toHaveBeenCalled();
    });
});
