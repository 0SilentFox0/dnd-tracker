'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { GrantArtifactDialog } from '../stash/GrantArtifactDialog';
import { InventoryLogPanel } from '../stash/InventoryLogPanel';
import { ItemDialog } from '../stash/ItemDialog';
import { MoneyDialog, type MoneyMode } from '../stash/MoneyDialog';
import { TransferArtifactDialog } from '../tokens/TransferArtifactDialog';
import { AddMenu } from './AddMenu';
import { BackpackGrid } from './BackpackGrid';
import { EquipmentGrid } from './EquipmentGrid';
import { InventorySkeleton } from './InventorySkeleton';
import {
    ItemActions,
    ItemBody,
    ItemDetails,
    selectionTitle,
    type TransferTarget,
} from './ItemDetails';
import { PurseBar } from './PurseBar';

import { EmptyState, QueryState } from '@/components/common/states';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useInventory } from '@/lib/hooks/characters';
import { useLastDefined } from '@/lib/hooks/common';
import { useSeenOnOpen } from '@/lib/hooks/notifications';
import { useCampaignSystem, useCurrency } from '@/lib/hooks/systems';
import type { SpecialItem } from '@/types/inventory';

export function InventoryTab({ inBattle = false }: { inBattle?: boolean }) {
    const { campaignId, characterId, sheet } = useProfile();

    const t = useTranslations('inventory.tab');

    const tg = useTranslations('inventory.grid');

    const inv = useInventory(campaignId, characterId, sheet);

    const currency = useCurrency(campaignId);

    const { system } = useCampaignSystem(campaignId, sheet.system);

    const ui = systemUiOf(system.key, system.modules);

    const EquippedSummary = ui.EquippedSummary;

    const newIds = useSeenOnOpen(campaignId, {
        types: ['item'],
        enabled: sheet.viewer.isOwner && !sheet.viewer.isDM,
    });

    const [transfer, setTransfer] = useState<TransferTarget | null>(null);

    const [editing, setEditing] = useState<SpecialItem | 'new' | null>(null);

    const [money, setMoney] = useState<MoneyMode | null>(null);

    const shownTransfer = useLastDefined(transfer);

    const shownEditing = useLastDefined(editing);

    const shownMoney = useLastDefined(money);

    const [grantOpen, setGrantOpen] = useState(false);

    const [addOpen, setAddOpen] = useState(false);

    const [logOpen, setLogOpen] = useState(false);

    const on = {
        transfer: (t: TransferTarget) => {
            inv.selection.set(null);
            setTransfer(t);
        },
        edit: (item: SpecialItem) => {
            inv.selection.set(null);
            setEditing(item);
        },
    };

    const onAdd = () =>
        inv.access.isDM ? setAddOpen(true) : setEditing('new');

    const selected = inv.selection.value;

    const { desktop } = inv.layout;

    return (
        <div className="space-y-4">
            <div className="gap-4 max-lg:space-y-4 lg:grid lg:grid-cols-2">
                <div className="ds-panel space-y-4 rounded-xl p-4 sm:p-5">
                    <h3 className="hud-title text-xl text-hud-ink">
                        {t('equipment')}
                    </h3>
                    {sheet.items.attunement && (
                        <p className="text-center text-sm text-hud-muted">
                            {t('attunement', {
                                used: sheet.items.attunement.used,
                                limit: sheet.items.attunement.limit,
                            })}
                        </p>
                    )}
                    <EquipmentGrid inv={inv} />
                    {EquippedSummary && (
                        <EquippedSummary
                            campaignId={campaignId}
                            characterId={characterId}
                        />
                    )}
                    {desktop && (
                        <div className="border-t border-hud-rule pt-4">
                            <ItemDetails inv={inv} on={on} />
                        </div>
                    )}
                </div>
                <div className="ds-panel space-y-4 rounded-xl p-4 sm:p-5">
                    {inv.access.pending ? (
                        <EmptyState title={t('pending')} />
                    ) : (
                        inv.backpack && (
                            <>
                                <h3 className="hud-title text-xl text-hud-ink">
                                    {tg('backpack')}
                                </h3>
                                <QueryState
                                    query={inv.backpack.query}
                                    loading={<InventorySkeleton />}
                                >
                                    {(view) => (
                                        <>
                                            <PurseBar
                                                purse={view.purse}
                                                access={inv.access}
                                                onMode={setMoney}
                                                currency={currency}
                                            />
                                            <BackpackGrid
                                                inv={inv}
                                                onAdd={onAdd}
                                                newIds={newIds}
                                            />
                                            {!inBattle && (
                                                <p className="text-sm text-hud-muted">
                                                    {t('combatNote')}
                                                </p>
                                            )}
                                        </>
                                    )}
                                </QueryState>
                            </>
                        )
                    )}
                </div>
            </div>
            {ui.sheet?.itemSections?.map((Section, i) => (
                <Section key={i} sheet={sheet} variant="inventory" />
            ))}
            {!inv.access.pending && (
                <div className="space-y-2">
                    <Button
                        variant="outline"
                        size="sm"
                        aria-expanded={logOpen}
                        onClick={() => setLogOpen((o) => !o)}
                    >
                        {t('log')} {logOpen ? '▾' : '▸'}
                    </Button>
                    {logOpen && <InventoryLogPanel />}
                </div>
            )}
            <ResponsiveDialog
                hud
                open={!desktop && !!selected}
                onOpenChange={(o) => !o && inv.selection.set(null)}
                title={selected ? selectionTitle(selected) : ''}
                footer={<ItemActions inv={inv} on={on} />}
            >
                <ItemBody selection={selected} withTitle={false} />
            </ResponsiveDialog>
            <AddMenu
                open={addOpen}
                onOpenChange={setAddOpen}
                isDM={inv.access.isDM}
                on={{
                    grant: () => {
                        setAddOpen(false);
                        setGrantOpen(true);
                    },
                    item: () => {
                        setAddOpen(false);
                        setEditing('new');
                    },
                }}
            />
            <Presence show={grantOpen}>
                {(o) => (
                    <GrantArtifactDialog open={o} onOpenChange={setGrantOpen} />
                )}
            </Presence>
            <Presence show={!!editing}>
                {(o) =>
                    shownEditing && (
                        <ItemDialog
                            item={shownEditing === 'new' ? null : shownEditing}
                            open={o}
                            onOpenChange={(v) => !v && setEditing(null)}
                        />
                    )
                }
            </Presence>
            <Presence show={!!money && !!inv.purse}>
                {(o) =>
                    shownMoney &&
                    inv.purse && (
                        <MoneyDialog
                            mode={shownMoney}
                            purse={inv.purse}
                            currency={currency}
                            open={o}
                            onOpenChange={(v) => !v && setMoney(null)}
                        />
                    )
                }
            </Presence>
            <Presence show={!!transfer}>
                {(o) =>
                    shownTransfer && (
                        <TransferArtifactDialog
                            artifact={shownTransfer.artifact}
                            source={shownTransfer.source}
                            open={o}
                            onOpenChange={(v) => !v && setTransfer(null)}
                        />
                    )
                }
            </Presence>
        </div>
    );
}
