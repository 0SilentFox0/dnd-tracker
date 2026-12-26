'use client';

import { useState } from 'react';

import type { InventoryModel } from './useInventory';

import type {
    MoneyMode,
    SpecialItem,
    TransferTarget,
} from '@/types/characters/inventory';

/** Which dialog of the inventory tab is open and about what */
export function useInventoryDialogs({
    access,
    selection,
}: Pick<InventoryModel, 'access' | 'selection'>) {
    const [transfer, setTransfer] = useState<TransferTarget | null>(null);

    const [editing, setEditing] = useState<SpecialItem | 'new' | null>(null);

    const [money, setMoney] = useState<MoneyMode | null>(null);

    const [grantOpen, setGrantOpen] = useState(false);

    const [addOpen, setAddOpen] = useState(false);

    return {
        transfer: { value: transfer, set: setTransfer },
        editing: { value: editing, set: setEditing },
        money: { value: money, set: setMoney },
        grant: { open: grantOpen, setOpen: setGrantOpen },
        add: { open: addOpen, setOpen: setAddOpen },
        openAdd: () => (access.isDM ? setAddOpen(true) : setEditing('new')),
        onItem: {
            transfer: (target: TransferTarget) => {
                selection.set(null);
                setTransfer(target);
            },
            edit: (item: SpecialItem) => {
                selection.set(null);
                setEditing(item);
            },
        },
    };
}

export type InventoryDialogsModel = ReturnType<typeof useInventoryDialogs>;
