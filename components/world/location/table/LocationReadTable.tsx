'use client';

import { type ReactNode, useState } from 'react';

import { LocationTableFrame } from './LocationTableFrame';
import { LocationTableModal } from './LocationTableModal';

export function LocationReadTable({ rows }: { rows: ReactNode }) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <LocationTableFrame onExpand={() => setOpen(true)}>
                <table>
                    <tbody>{rows}</tbody>
                </table>
            </LocationTableFrame>
            <LocationTableModal open={open} onOpenChange={setOpen}>
                <table>
                    <tbody>{rows}</tbody>
                </table>
            </LocationTableModal>
        </>
    );
}
