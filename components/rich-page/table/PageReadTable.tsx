'use client';

import { type ReactNode, useState } from 'react';

import { PageTableFrame } from './PageTableFrame';
import { PageTableModal } from './PageTableModal';

export function PageReadTable({ rows }: { rows: ReactNode }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <PageTableFrame onExpand={() => setOpen(true)}>
                <table>
                    <tbody>{rows}</tbody>
                </table>
            </PageTableFrame>
            <PageTableModal open={open} onOpenChange={setOpen}>
                <table>
                    <tbody>{rows}</tbody>
                </table>
            </PageTableModal>
        </>
    );
}
