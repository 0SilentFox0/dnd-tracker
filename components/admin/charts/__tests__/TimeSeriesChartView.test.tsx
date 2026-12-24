// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import TimeSeriesChartView from '../TimeSeriesChartView';
import type { TimeSeriesChartProps } from '../types';

const h = vi.hoisted(() => ({
    drawn: [] as { name: string; props: Record<string, unknown> }[],
}));

function mark(name: string) {
    return function Mark(props: { children?: ReactNode }) {
        h.drawn.push({ name, props: props as Record<string, unknown> });

        return <div data-mark={name}>{props.children}</div>;
    };
}

vi.mock('recharts', () => ({
    Area: mark('Area'),
    AreaChart: mark('AreaChart'),
    Bar: mark('Bar'),
    BarChart: mark('BarChart'),
    CartesianGrid: mark('CartesianGrid'),
    Line: mark('Line'),
    LineChart: mark('LineChart'),
    ReferenceLine: mark('ReferenceLine'),
    ResponsiveContainer: mark('ResponsiveContainer'),
    Tooltip: mark('Tooltip'),
    XAxis: mark('XAxis'),
    YAxis: mark('YAxis'),
}));

const DAY = 86_400_000;

const base: TimeSeriesChartProps = {
    title: 'Requests',
    times: [0, DAY],
    series: [
        { id: 'a', label: 'Alpha', values: [1, 2] },
        { id: 'b', label: 'Beta', values: [3] },
    ],
    format: (v) => `${v} req`,
};

const draw = (props: Partial<TimeSeriesChartProps> = {}) => {
    h.drawn = [];

    const { container } = render(<TimeSeriesChartView {...base} {...props} />);

    return { container, names: h.drawn.map((d) => d.name) };
};

const propsOf = (name: string, at = 0) =>
    h.drawn.filter((d) => d.name === name)[at].props;

const AXES = ['CartesianGrid', 'XAxis', 'YAxis', 'Tooltip'];

afterEach(cleanup);

describe('TimeSeriesChartView', () => {
    it('lines: axes first, one line per series over the merged rows', () => {
        const { names } = draw();

        expect(names).toEqual([
            'ResponsiveContainer',
            'LineChart',
            ...AXES,
            'Line',
            'Line',
        ]);
        expect(propsOf('LineChart').data).toEqual([
            { t: 0, a: 1, b: 3 },
            { t: DAY, a: 2, b: null },
        ]);
        expect(propsOf('Line', 1)).toMatchObject({
            dataKey: 'b',
            name: 'Beta',
            stroke: 'var(--c2)',
        });
        expect(propsOf('YAxis').domain).toEqual([0, 'auto']);
        expect(screen.getByRole('img', { name: 'Requests' }).style.height).toBe(
            '260px'
        );
    });

    it('bars: stacked by sign around a zero line, free domain', () => {
        const { names } = draw({ options: { kind: 'bars' } });

        expect(names).toEqual([
            'ResponsiveContainer',
            'BarChart',
            ...AXES,
            'ReferenceLine',
            'Bar',
            'Bar',
        ]);
        expect(propsOf('BarChart').stackOffset).toBe('sign');
        expect(propsOf('ReferenceLine').y).toBe(0);
        expect(propsOf('Bar')).toMatchObject({
            stackId: 'a',
            fill: 'var(--c1)',
        });
        expect(propsOf('YAxis').domain).toEqual(['auto', 'auto']);
    });

    it('areas: every series is filled by its own gradient', () => {
        const { names, container } = draw({ options: { kind: 'area' } });

        expect(names).toEqual([
            'ResponsiveContainer',
            'AreaChart',
            ...AXES,
            'Area',
            'Area',
        ]);

        const ids = [...container.querySelectorAll('[id]')].map((el) => el.id);

        expect(ids).toHaveLength(2);
        expect([propsOf('Area').fill, propsOf('Area', 1).fill]).toEqual(
            ids.map((id) => `url(#${id})`)
        );
    });

    it('a limit adds a dashed line and a legend row', () => {
        const { names } = draw({
            options: { limit: { value: 10, label: 'Cap' }, height: 'fill' },
        });

        expect(names.slice(2, 7)).toEqual([...AXES, 'ReferenceLine']);
        expect(propsOf('ReferenceLine')).toMatchObject({
            y: 10,
            ifOverflow: 'extendDomain',
        });
        expect(
            screen.getAllByRole('listitem').map((li) => li.textContent)
        ).toEqual(['Alpha', 'Beta', 'Cap']);
        expect(screen.getByRole('img').style.height).toBe('');
    });

    it('the tooltip lists the values of the hovered moment', () => {
        draw();

        const content = propsOf('Tooltip').content as (p: {
            active: boolean;
            payload: unknown[];
            label: number;
        }) => ReactNode;

        const { container } = render(
            content({
                active: true,
                payload: [{ name: 'Alpha', value: 2, color: 'red' }],
                label: DAY,
            })
        );

        expect(container.textContent).toContain('2 req');
        expect(container.textContent).toContain('1970');
        expect(content({ active: false, payload: [], label: 0 })).toBeNull();
    });
});
