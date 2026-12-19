// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/hooks/terrain-location', async (orig) => ({
    ...(await orig<object>()),
    useSettlementSwatches: () => new Map(),
}));

import { SettlementPalettePanel } from '../SettlementPalettePanel';
import { SettlementParamsPanel } from '../SettlementParamsPanel';

import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { DEFAULT_SETTLEMENT_TOOL_STATE } from '@/lib/hooks/terrain-location';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

enableRealIntl();

afterEach(cleanup);

const api = (tool = 'settlement-place') =>
    ({ scene: emptyLocationScene({ w: 1400, h: 1000 }, 1), tool, setTool: vi.fn(), updateScene: vi.fn() }) as unknown as TerrainEditorApi & { setTool: ReturnType<typeof vi.fn> };

const render = (ui: React.ReactElement) => renderWithIntl(ui, { locale: 'uk', namespaces: ['common', 'terrain'] });

describe('SettlementPalettePanel', () => {
    it('shows five labelled groups and activates the placing tool on a pick', async () => {
        const a = api('material');

        const set = vi.fn();

        await render(<SettlementPalettePanel api={a} tools={{ state: DEFAULT_SETTLEMENT_TOOL_STATE, set }} />);

        for (const g of ['Житло', 'Громада', 'Укріплення', 'Вода і млини', 'Інше']) expect(screen.getByRole('heading', { name: g })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Таверна' }));

        expect(set).toHaveBeenCalledWith({ brush: 'tavern' });
        expect(a.setTool).toHaveBeenCalledWith('settlement-place');
    });

    it('marks only the active brush as pressed while placing', async () => {
        await render(<SettlementPalettePanel api={api()} tools={{ state: { ...DEFAULT_SETTLEMENT_TOOL_STATE, brush: 'well' }, set: vi.fn() }} />);

        expect(screen.getByRole('button', { name: 'Колодязь' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Таверна' })).toHaveAttribute('aria-pressed', 'false');
    });
});

describe('SettlementParamsPanel', () => {
    const tools = (state = DEFAULT_SETTLEMENT_TOOL_STATE, status = null as never) => ({ state, set: vi.fn(), status });

    it('shows the road kind only for the road brush', async () => {
        await render(<SettlementParamsPanel api={api()} tools={tools()} />);

        expect(screen.queryByRole('combobox', { name: 'Дорога' })).toBeNull();

        cleanup();

        await render(<SettlementParamsPanel api={api()} tools={tools({ ...DEFAULT_SETTLEMENT_TOOL_STATE, brush: 'road' })} />);

        expect(screen.getByRole('combobox', { name: 'Дорога' })).toBeInTheDocument();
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
