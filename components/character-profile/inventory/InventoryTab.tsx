'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';
import { InventoryLogPanel } from '../stash/InventoryLogPanel';
import { BackpackGrid } from './BackpackGrid';
import { EquipmentGrid } from './EquipmentGrid';
import { InventoryDialogs } from './InventoryDialogs';
import { InventorySkeleton } from './InventorySkeleton';
import { ItemDetails } from './ItemDetails';
import { PurseBar } from './PurseBar';

import { EmptyState, QueryState } from '@/components/common/states';
import { systemUiOf } from '@/components/systems';
import { Button } from '@/components/ui/button';
import { useInventory, useInventoryDialogs } from '@/lib/hooks/characters';
import { useSeenOnOpen } from '@/lib/hooks/notifications';
import { useCampaignSystem, useCurrency } from '@/lib/hooks/systems';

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

    const dialogs = useInventoryDialogs(inv);

    const [logOpen, setLogOpen] = useState(false);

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
                            <ItemDetails inv={inv} on={dialogs.onItem} />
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
                                                onMode={dialogs.money.set}
                                                currency={currency}
                                            />
                                            <BackpackGrid
                                                inv={inv}
                                                onAdd={dialogs.openAdd}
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
            <InventoryDialogs inv={inv} dialogs={dialogs} currency={currency} />
        </div>
    );
}
