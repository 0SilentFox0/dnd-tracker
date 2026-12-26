'use client';

import { useProfile } from '../ProfileContext';
import { ArtifactRow, GrantDetails } from './GrantDetails';

import {
    EmptyState,
    ErrorState,
    LoadingState,
} from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useGrantArtifactForm } from '@/lib/hooks/characters';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { FreeArtifact } from '@/types/characters/inventory';

interface GrantArtifactDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function GrantArtifactDialog({
    open,
    onOpenChange,
}: GrantArtifactDialogProps) {
    const { campaignId, characterId } = useProfile();

    const t = useTranslator();

    const form = useGrantArtifactForm({
        campaignId,
        characterId,
        open,
        onOpenChange,
    });

    const { picked, artifacts, actions } = form;

    const kindLabel = (a: FreeArtifact) =>
        a.property
            ? t('inventory.grant.kind.property')
            : a.consumable
              ? t('inventory.grant.kind.consumable')
              : a.gear
                ? t('inventory.grant.kind.gear')
                : null;

    const subtitle = (a: FreeArtifact) =>
        [t(`artifacts.slots.${a.slot}`), kindLabel(a)]
            .filter(Boolean)
            .join(' · ');

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={actions.close}
            title={
                picked?.property
                    ? t('inventory.grant.baseTitle', { name: picked.name })
                    : t('inventory.grant.title')
            }
            footer={
                form.detail && !form.isLoading ? (
                    <>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={actions.back}
                        >
                            {t('common.actions.back')}
                        </Button>
                        <Button
                            type="button"
                            disabled={!form.canGrant}
                            onClick={actions.submit}
                        >
                            {t('inventory.grant.submit')}
                        </Button>
                    </>
                ) : undefined
            }
        >
            {form.isLoading ? (
                <LoadingState count={3} />
            ) : picked && form.detail ? (
                <GrantDetails form={form} picked={picked} />
            ) : form.loadError && artifacts.length === 0 ? (
                <ErrorState error={form.loadError} onRetry={form.reload} />
            ) : artifacts.length === 0 ? (
                <EmptyState title={t('inventory.grant.noArtifacts')} />
            ) : (
                <ul>
                    {artifacts.map((a) => (
                        <ArtifactRow
                            key={a.id}
                            a={a}
                            subtitle={subtitle(a)}
                            disabled={form.isPending}
                            onClick={() => actions.pick(a)}
                        />
                    ))}
                </ul>
            )}
        </ResponsiveDialog>
    );
}
