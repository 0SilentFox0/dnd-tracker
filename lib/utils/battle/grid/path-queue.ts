/** Smallest cost first, the earlier push on a tie. */
export class PathQueue {
    private readonly costs: number[] = [];
    private readonly cells: number[] = [];
    private readonly heap: number[] = [];

    get size(): number {
        return this.heap.length;
    }

    push(cost: number, cell: number): void {
        const { heap } = this;

        const entry = this.costs.length;

        this.costs.push(cost);
        this.cells.push(cell);

        let i = heap.length;

        while (i > 0) {
            const up = (i - 1) >> 1;

            if (!this.before(entry, heap[up])) break;

            heap[i] = heap[up];
            i = up;
        }

        heap[i] = entry;
    }

    pop(): number {
        const { heap } = this;

        const top = heap[0];

        const size = heap.length - 1;

        const last = heap[size];

        heap.length = Math.max(0, size);

        if (size > 0) {
            let i = 0;

            for (;;) {
                let child = 2 * i + 1;

                if (child >= size) break;

                if (
                    child + 1 < size &&
                    this.before(heap[child + 1], heap[child])
                )
                    child++;

                if (!this.before(heap[child], last)) break;

                heap[i] = heap[child];
                i = child;
            }

            heap[i] = last;
        }

        return this.cells[top];
    }

    private before(a: number, b: number): boolean {
        const byCost = this.costs[a] - this.costs[b];

        return byCost < 0 || (byCost === 0 && a < b);
    }
}
