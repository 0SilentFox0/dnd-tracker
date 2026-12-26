'use client';

import { useTranslations } from 'next-intl';

import { GridTypeChoice } from '@/components/battle/setup/map/shared/GridTypeChoice';
import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import type { NewMapForm } from '@/lib/hooks/battle-maps';
import { useDraftState } from '@/lib/hooks/common';
import { MIN_SIDE } from '@/lib/utils/battle/grid';
import type { GridKind } from '@/types/battle/grid';

const INITIAL = {
    name: '',
    cols: DEFAULT_BATTLE_MAP.cols as number,
    rows: DEFAULT_BATTLE_MAP.rows as number,
    gridType: 'square' as GridKind,
};

export function CreateMapDialog({
    open,
    onOpenChange,
    pending,
    onSubmit,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    pending: boolean;
    onSubmit: (form: NewMapForm) => void;
}) {
    const tf = useTranslations('common.form');

    const t = useTranslations('maps.create');

    const tActions = useTranslations('common.actions');

    const { draft, set } = useDraftState(INITIAL);

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('title'),
                description: t('description'),
            }}
            submit={{
                label: t('submit'),
                canSubmit: !!draft.name.trim(),
                hint: tf('nameRequired'),
                pending,
            }}
            cancel={{ label: tActions('cancel') }}
            form={{ id: 'create-map-form' }}
            onSubmit={() =>
                onSubmit({
                    name: draft.name.trim(),
                    cols: draft.cols,
                    rows: draft.rows,
                    gridType: draft.gridType,
                })
            }
        >
            <div className="space-y-2">
                <Label htmlFor="create-map-name">{t('name')}</Label>
                <Input
                    id="create-map-name"
                    value={draft.name}
                    maxLength={80}
                    required
                    placeholder={t('namePlaceholder')}
                    onChange={(e) => set('name', e.target.value)}
                />
            </div>
            <GridTypeChoice
                value={draft.gridType}
                onChange={(v) => set('gridType', v)}
            />
            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                    <Label htmlFor="create-map-cols">{t('cols')}</Label>
                    <BoundedNumberInput
                        id="create-map-cols"
                        value={draft.cols}
                        min={MIN_SIDE}
                        max={MAP_LIMITS.tileMaxSide}
                        onCommit={(cols) => set('cols', cols)}
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="create-map-rows">{t('rows')}</Label>
                    <BoundedNumberInput
                        id="create-map-rows"
                        value={draft.rows}
                        min={MIN_SIDE}
                        max={MAP_LIMITS.tileMaxSide}
                        onCommit={(rows) => set('rows', rows)}
                    />
                </div>
            </div>
        </FormDialog>
    );
}
