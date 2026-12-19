// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/terrain-location', async (orig) => ({
    ...(await orig<object>()),
    useSettlementSwatches: () => new Map(),
    useSettlementStylePreviews: () => ({ previewOf: () => undefined }),
}));

const confirm = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common', async (orig) => ({ ...(await orig<object>()), useConfirm: () => confirm }));

import { SettlementPalettePanel } from '../SettlementPalettePanel';
import { SettlementParamsPanel } from '../SettlementParamsPanel';
import { SettlementStylePanel } from '../SettlementStylePanel';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { paletteGroupsStore } from '@/lib/hooks/terrain/usePaletteGroups';
import { DEFAULT_SETTLEMENT_TOOL_STATE } from '@/lib/hooks/terrain-location';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { PaletteId } from '@/lib/utils/terrain/settlement/edit/palette';
import { emptyLocationScene, emptySettlement } from '@/lib/utils/terrain/settlement/scene';

enableRealIntl();

afterEach(cleanup);

const api = (tool = 'settlement-place') =>
    ({ scene: emptyLocationScene({ w: 1400, h: 1000 }, 1), tool, setTool: vi.fn(), updateScene: vi.fn() }) as unknown as TerrainEditorApi & { setTool: ReturnType<typeof vi.fn> };

const render = (ui: React.ReactElement) => renderWithIntl(ui, { locale: 'uk', namespaces: ['common', 'terrain'] });

describe('SettlementPalettePanel', () => {
    const state = (brush: PaletteId = 'mix') => ({ ...DEFAULT_SETTLEMENT_TOOL_STATE, brush });

    beforeEach(() => paletteGroupsStore('settlement-build').set(null));

    it('renders nothing outside the Build tool', async () => {
        const { container } = await render(<SettlementPalettePanel api={api('material')} tools={{ state: state(), set: vi.fn() }} />);

        expect(container).toBeEmptyDOMElement();
    });

    it('opens only the group of the selected brush at first', async () => {
        await render(<SettlementPalettePanel api={api()} tools={{ state: state('well'), set: vi.fn() }} />);

        const expanded = (g: RegExp) => screen.getByRole('button', { name: g }).getAttribute('aria-expanded');

        expect(expanded(/Житло/)).toBe('true');

        for (const g of [/Громада/, /Укріплення/, /Вода і млини/, /Інше/]) expect(expanded(g)).toBe('false');
    });

    it('lets several groups stay open and remembers them', async () => {
        await render(<SettlementPalettePanel api={api()} tools={{ state: state(), set: vi.fn() }} />);

        fireEvent.click(screen.getByRole('button', { name: /Громада/ }));

        const expanded = (g: RegExp) => screen.getByRole('button', { name: g }).getAttribute('aria-expanded');

        await waitFor(() => expect(expanded(/Громада/)).toBe('true'));
        expect(expanded(/Житло/)).toBe('true');

        cleanup();

        await render(<SettlementPalettePanel api={api()} tools={{ state: state(), set: vi.fn() }} />);

        expect(expanded(/Громада/)).toBe('true');
    });

    it('picks a brush', async () => {
        const set = vi.fn();

        await render(<SettlementPalettePanel api={api()} tools={{ state: state(), set }} />);

        fireEvent.click(screen.getByRole('button', { name: 'Таверна' }));

        expect(set).toHaveBeenCalledWith({ brush: 'tavern' });
    });

    it('marks only the active brush as pressed', async () => {
        await render(<SettlementPalettePanel api={api()} tools={{ state: state('well'), set: vi.fn() }} />);

        expect(screen.getByRole('button', { name: 'Колодязь' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Таверна' })).toHaveAttribute('aria-pressed', 'false');
    });
});

describe('SettlementParamsPanel', () => {
    const tools = (state = DEFAULT_SETTLEMENT_TOOL_STATE, status = null as never) => ({ state, set: vi.fn(), status });

    it('shows the road kind only for the road brush', async () => {
        await render(<SettlementParamsPanel api={api()} tools={tools()} />);

        expect(screen.queryByRole('group', { name: 'Дорога' })).toBeNull();

        cleanup();

        await render(<SettlementParamsPanel api={api()} tools={tools({ ...DEFAULT_SETTLEMENT_TOOL_STATE, brush: 'road' })} />);

        expect(screen.getByRole('group', { name: 'Дорога' })).toBeInTheDocument();
    });

    it('picks the roof from tiles and the mode and yards from icon segments', async () => {
        const t = tools();

        await render(<SettlementParamsPanel api={api()} tools={t} />);

        fireEvent.click(screen.getByRole('button', { name: "Солом'яний" }));

        expect(t.set).toHaveBeenCalledWith({ roof: 'thatch' });

        fireEvent.click(screen.getByRole('radio', { name: 'Група (Q)' }));

        expect(t.set).toHaveBeenCalledWith({ mode: 'group' });

        fireEvent.click(screen.getByRole('radio', { name: 'Без дворів' }));

        expect(t.set).toHaveBeenCalledWith({ yards: false });
    });

    it('shows rotation and variant as a key row', async () => {
        await render(<SettlementParamsPanel api={api()} tools={tools()} />);

        expect(screen.getByText('R').tagName).toBe('KBD');
        expect(screen.getByText('V').tagName).toBe('KBD');
    });

    it('switches to the eraser filters while erasing', async () => {
        await render(<SettlementParamsPanel api={api('settlement-erase')} tools={tools()} />);

        expect(screen.getByText('Дерева')).toBeInTheDocument();
        expect(screen.getByText('Поля')).toBeInTheDocument();
        expect(screen.queryByText('Щільність')).toBeNull();
    });

    it('shows the refusal reason', async () => {
        await render(<SettlementParamsPanel api={api()} tools={tools(DEFAULT_SETTLEMENT_TOOL_STATE, 'road' as never)} />);

        expect(screen.getByRole('status')).toHaveTextContent('Тут дорога');
    });
});

describe('SettlementStylePanel', () => {
    afterEach(() => confirm.mockReset());

    it('switches the palette and the look as undoable scene patches', async () => {
        const a = api();

        await render(<SettlementStylePanel api={a} />);

        fireEvent.click(screen.getByRole('button', { name: 'Пергамент' }));

        expect(a.updateScene).toHaveBeenCalledWith({ style: 'ink' });

        fireEvent.click(screen.getByRole('button', { name: 'Мальований' }));

        expect(a.updateScene).toHaveBeenCalledWith({ stampLook: 'painted' });
    });

    it('clears the buildings only after confirmation', async () => {
        const a = api();

        a.scene.settlement = emptySettlement({ w: 100, h: 100 }, 'x');

        confirm.mockResolvedValueOnce(false);

        await render(<SettlementStylePanel api={a} />);

        fireEvent.click(screen.getByRole('button', { name: 'Очистити всю забудову…' }));
        await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ destructive: true })));

        expect(a.updateScene).not.toHaveBeenCalled();

        confirm.mockResolvedValueOnce(true);
        fireEvent.click(screen.getByRole('button', { name: 'Очистити всю забудову…' }));

        await waitFor(() => expect(a.updateScene).toHaveBeenCalledWith({ settlement: expect.anything() }));
    });
});
