'use client';

import { GrantArtifactDialog } from '../stash/GrantArtifactDialog';
import { ItemDialog } from '../stash/ItemDialog';
import { MoneyDialog } from '../stash/MoneyDialog';
import { TransferArtifactDialog } from '../tokens/TransferArtifactDialog';
import { AddMenu } from './AddMenu';
import { ItemActions, ItemBody, selectionTitle } from './ItemDetails';

import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type {
    InventoryDialogsModel,
    InventoryModel,
} from '@/lib/hooks/characters';
import { useLastDefined } from '@/lib/hooks/common';
import type { CurrencyView } from '@/lib/hooks/systems';

interface InventoryDialogsProps {
    inv: InventoryModel;
    dialogs: InventoryDialogsModel;
    currency?: CurrencyView;
}

export function InventoryDialogs({
    inv,
    dialogs: { transfer, editing, money, grant, add, onItem },
    currency,
}: InventoryDialogsProps) {
    const shownTransfer = useLastDefined(transfer.value);

    const shownEditing = useLastDefined(editing.value);

    const shownMoney = useLastDefined(money.value);

    const selected = inv.selection.value;

    return (
        <>
            <ResponsiveDialog
                hud
                open={!inv.layout.desktop && !!selected}
                onOpenChange={(o) => !o && inv.selection.set(null)}
                title={selected ? selectionTitle(selected) : ''}
                footer={<ItemActions inv={inv} on={onItem} />}
            >
                <ItemBody selection={selected} withTitle={false} />
            </ResponsiveDialog>
            <AddMenu
                open={add.open}
                onOpenChange={add.setOpen}
                isDM={inv.access.isDM}
                on={{
                    grant: () => {
                        add.setOpen(false);
                        grant.setOpen(true);
                    },
                    item: () => {
                        add.setOpen(false);
                        editing.set('new');
                    },
                }}
            />
            <Presence show={grant.open}>
                {(o) => (
                    <GrantArtifactDialog
                        open={o}
                        onOpenChange={grant.setOpen}
                    />
                )}
            </Presence>
            <Presence show={!!editing.value}>
                {(o) =>
                    shownEditing && (
                        <ItemDialog
                            item={shownEditing === 'new' ? null : shownEditing}
                            open={o}
                            onOpenChange={(v) => !v && editing.set(null)}
                        />
                    )
                }
            </Presence>
            <Presence show={!!money.value && !!inv.purse}>
                {(o) =>
                    shownMoney &&
                    inv.purse && (
                        <MoneyDialog
                            mode={shownMoney}
                            purse={inv.purse}
                            currency={currency}
                            open={o}
                            onOpenChange={(v) => !v && money.set(null)}
                        />
                    )
                }
            </Presence>
            <Presence show={!!transfer.value}>
                {(o) =>
                    shownTransfer && (
                        <TransferArtifactDialog
                            artifact={shownTransfer.artifact}
                            source={shownTransfer.source}
                            open={o}
                            onOpenChange={(v) => !v && transfer.set(null)}
                        />
                    )
                }
            </Presence>
        </>
    );
}
