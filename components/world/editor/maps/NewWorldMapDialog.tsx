'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useWorldEditorContext } from '../WorldEditorContext';
import { MapFileDropzone } from './MapFileDropzone';
import { NestedMapModeToggle } from './NestedMapModeToggle';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Button } from '@/components/ui/button';
import { FormField, LabeledInput } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { WORLD_NAME_MAX } from '@/lib/constants/campaign/world';
import { useNestedEntryMode, useTerrainEntryHost } from '@/lib/hooks/terrain-location';
import {
    NEW_POINT,
    useCreateWorldMap,
    useNewMapAttach,
} from '@/lib/hooks/world';
import type { WorldMarker } from '@/types/campaign/world';

interface Props {
    open: boolean;
    onOpenChange(v: boolean): void;
    parentMarker?: Pick<WorldMarker, 'id' | 'name'> & { icon?: string | null };
}

// the key remounts the form so every opening starts from a clean state
export function NewWorldMapDialog(props: Props) {
    const { open, onOpenChange, parentMarker } = props;

    const ctx = useWorldEditorContext();

    const { campaignId, openMap } = ctx;

    const attach = useNewMapAttach(ctx, !parentMarker);

    const tn = useTranslations('worldEditor.newMap');

    const [name, setName] = useState(parentMarker?.name ?? '');

    const formKey = `${open}:${parentMarker?.id}`;

    const [seenKey, setSeenKey] = useState(formKey);

    if (seenKey !== formKey) {
        setSeenKey(formKey);
        setName(parentMarker?.name ?? '');
    }

    const host = useTerrainEntryHost();

    const entryMode = useNestedEntryMode({ campaignId, nested: !!parentMarker, parentIcon: parentMarker?.icon });

    const startEntry = async (kind: 'paint' | 'generate') => {
        let target;

        try {
            target = await attach.resolve(name.trim() || tn('title'));
        } catch {
            return;
        }

        host.start(
            {
                nested: !!parentMarker,
                mode: entryMode.mode,
                campaignId,
                name,
                defaultName: tn('title'),
                parentMarkerId: parentMarker?.id ?? target.markerId,
                onClosed: (id) => {
                    if (!id) {
                        if (target.created && target.markerId)
                            void attach.release(target.markerId);

                        return;
                    }

                    onOpenChange(false);
                    openMap(id);
                },
            },
            kind
        );
    };

    return (
        <NewWorldMapDialogForm
            key={formKey}
            {...props}
            open={open && !host.active}
            name={name}
            setName={setName}
            attach={attach}
            entry={{ start: (kind) => void startEntry(kind), active: host.active, mode: entryMode }}
        />
    );
}

interface Entry {
    start(kind: 'paint' | 'generate'): void;
    active: boolean;
    mode: ReturnType<typeof useNestedEntryMode>;
}

function NewWorldMapDialogForm({
    open,
    onOpenChange,
    parentMarker,
    name,
    setName,
    entry,
    attach,
}: Props & {
    name: string;
    setName(v: string): void;
    entry: Entry;
    attach: ReturnType<typeof useNewMapAttach>;
}) {
    const ctx = useWorldEditorContext();

    const tn = useTranslations('worldEditor.newMap');

    const t = useTranslations('world');

    const tc = useTranslations('common.actions');

    const [file, setFile] = useState<File | null>(null);

    const { submit, busy, error } = useCreateWorldMap({
        ctx,
        file,
        name,
        parentMarkerId: parentMarker?.id,
        attach,
        onCreated: () => onOpenChange(false),
    });

    const tWorld = useTranslations('terrain.world.entry');

    const tLocation = useTranslations('terrain.location.entry');

    const tt = entry.mode.mode === 'location' ? tLocation : tWorld;

    const pointOptions = attach.options.map((o) =>
        o.value === NEW_POINT ? { ...o, label: tn('newPoint') } : o
    );

    return (
        <FormDialog
                dialog={{
                    open,
                    onOpenChange,
                    title: tn(parentMarker ? 'titleMarker' : 'title'),
                    description: parentMarker
                        ? tn('descriptionMarker', {
                              name: parentMarker.name,
                          })
                        : tn('description'),
                }}
                submit={{
                    label: busy ? tn('uploading') : tc('create'),
                    canSubmit: !!file && !!name.trim(),
                    pending: busy,
                }}
                cancel={{ label: tc('cancel') }}
                form={{ id: 'new-world-map-form', className: 'world-fields space-y-3' }}
                onSubmit={submit}
            >
                <LabeledInput
                    label={t('name')}
                    required
                    maxLength={WORLD_NAME_MAX}
                    value={name}
                    error={error ?? undefined}
                    onChange={(e) => setName(e.target.value)}
                />
                {attach.needed && (
                    <FormField
                        label={tn('attachTo')}
                        required
                        description={
                            attach.hasFree ? undefined : tn('noFreeMarkers')
                        }
                    >
                        <SelectField
                            aria-label={tn('attachTo')}
                            value={attach.value}
                            onValueChange={attach.setValue}
                            options={pointOptions}
                            required
                        />
                    </FormField>
                )}
                <FormField label={tn('image')} required>
                    <MapFileDropzone file={file} onFile={setFile} />
                </FormField>
                {entry.mode.showToggle && (
                    <NestedMapModeToggle
                        id="new-world-map-mode"
                        value={entry.mode.mode}
                        onChange={entry.mode.setMode}
                    />
                )}
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!name.trim() || entry.active}
                        onClick={() => entry.start('paint')}
                        className="flex-auto"
                    >
                        {tt('paint')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!name.trim() || entry.active}
                        onClick={() => entry.start('generate')}
                        className="flex-auto"
                    >
                        {tt('generate')}
                    </Button>
                </div>
            </FormDialog>
    );
}
