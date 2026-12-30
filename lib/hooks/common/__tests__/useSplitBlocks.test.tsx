// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useSplitBlocks } from '@/lib/hooks/common/useSplitBlocks';
import { type Piece, splitByPrefix } from '@/lib/utils/common/book/split';

const ROW = 20;

const HEADER = 30;

const PAGE = 400;

/** A table is as high as its header and rows; a row stands under the header and the rows before */
function rectOf(this: Element) {
    const rows = Array.from(this.closest('table')?.rows ?? []);

    const at = rows.indexOf(this as HTMLTableRowElement);

    const count = this.querySelectorAll('tr').length - 1;

    const top = at > 0 ? HEADER + (at - 1) * ROW : 0;

    const height = at >= 0 ? (at ? ROW : HEADER) : HEADER + count * ROW;

    return { top, bottom: top + height, height } as DOMRect;
}

const real = Element.prototype.getBoundingClientRect;

beforeEach(() => {
    Element.prototype.getBoundingClientRect = rectOf;
});

afterEach(() => {
    Element.prototype.getBoundingClientRect = real;
    cleanup();
});

const run = (atoms: number) => {
    const seen = { probes: [] as number[], pieces: [] as Piece[] };

    const blocks = [{ atoms, rows: 'tr' }];

    function Harness() {
        const { columnRef, probeRef, probes, pieces } = useSplitBlocks({
            blocks,
            pageHeight: PAGE,
            resetKey: 'k',
        });

        Object.assign(seen, { probes, pieces });

        return (
            <>
                <div ref={columnRef}>
                    <div>
                        <table>
                            <tbody>
                                {Array.from({ length: atoms + 1 }, (_, i) => (
                                    <tr key={i}>
                                        <td>{i}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
                <div ref={probeRef} />
            </>
        );
    }

    render(<Harness />);

    return seen;
};

describe('a long table', () => {
    it('is divided by its rows, with no copies, as copies would divide it', () => {
        const seen = run(150);

        const prefix = Array.from({ length: 151 }, (_, k) => HEADER + k * ROW);

        expect(seen.probes).toEqual([]);
        expect(seen.pieces).toEqual(
            splitByPrefix(prefix, { first: PAGE, page: PAGE }).map((r) => ({
                block: 0,
                ...r,
            }))
        );
    });

    it('a short one still asks for a copy per prefix', () => {
        expect(run(25).probes).toEqual([0]);
    });
});
