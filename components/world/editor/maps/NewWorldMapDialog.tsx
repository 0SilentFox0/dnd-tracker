'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useWorldEditorContext } from '../WorldEditorContext';
import { MapFileDropzone } from './MapFileDropzone';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { TerrainEntryEditor } from '@/components/terrain/location/TerrainEntryEditor';
import { Button } from '@/components/ui/button';
import { FormField, LabeledInput } from '@/components/ui/labeled-input';
import { WORLD_NAME_MAX } from '@/lib/constants/world';
import { useNotify } from '@/lib/hooks/common';
import { useTerrainEntryFlow } from '@/lib/hooks/terrain-location';
import { useWorldMapUpload } from '@/lib/hooks/world';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { WorldMarker } from '@/types/world';

interface Props {
    open: boolean;
    onOpenChange(v: boolean): void;
    parentMarker?: Pick<WorldMarker, 'id' | 'name'>;
}

// the key remounts the form so every opening starts from a clean state; the flow and editor live outside it
export function NewWorldMapDialog(props: Props) {
    const { open, onOpenChange, parentMarker } = props;

    const { campaignId, openMap } = useWorldEditorContext();

    const t = useTranslations('world');

    const [name, setName] = useState(parentMarker?.name ?? '');

    const formKey = `${open}:${parentMarker?.id}`;

    const [seenKey, setSeenKey] = useState(formKey);

    if (seenKey !== formKey) {
        setSeenKey(formKey);
        setName(parentMarker?.name ?? '');
    }

    const entry = useTerrainEntryFlow({
        nested: !!parentMarker,
        campaignId,
        name,
        defaultName: t('newMap.title'),
        parentMarkerId: parentMarker?.id,
        onClosed: (id) => {
            if (!id) return;

            onOpenChange(false);
            openMap(id);
        },
    });

    const { flow } = entry;

    const hidden = !!flow.editorProps || flow.dialog.open;

    return (
        <>
            <NewWorldMapDialogForm
                key={formKey}
                {...props}
                open={open && !hidden}
                name={name}
                setName={setName}
                entry={entry}
            />
            <TerrainEntryEditor entry={entry} />
        </>
    );
}

type Entry = ReturnType<typeof useTerrainEntryFlow>;

function NewWorldMapDialogForm({
    open,
    onOpenChange,
    parentMarker,
    name,
    setName,
    entry,
}: Props & { name: string; setName(v: string): void; entry: Entry }) {
    const { campaignId, editor, openMap } = useWorldEditorContext();

    const { upload, discard, uploading } = useWorldMapUpload(campaignId);

    const notify = useNotify();

    const t = useTranslations('world');

    const tc = useTranslations('common.actions');

    const [file, setFile] = useState<File | null>(null);

    const [error, setError] = useState<string | null>(null);

    const nested = !!parentMarker;

    const { flow } = entry;

    const tWorld = useTranslations('terrain.world.entry');

    const tLocation = useTranslations('terrain.location.entry');

    const tt = nested ? tLocation : tWorld;

    const busy = uploading || editor.map.create.isPending;

    const submit = async () => {
        if (!file || !name.trim()) return;

        let image;

        setError(null);

        try {
            image = await upload(file);
        } catch (err) {
            void notify(errorMessage(err, t('errors.uploadFailed')));

            return;
        }

        try {
            const created = await editor.map.create.mutateAsync({
                name: name.trim(),
                ...image,
                parentMarkerId: parentMarker?.id,
            });

            onOpenChange(false);
            openMap(created.id);
        } catch (err) {
            setError(errorMessage(err, t('errors.createMap')));
            void discard(image.imageUrl);
        }
    };

    return (
        <FormDialog
                dialog={{
                    open,
                    onOpenChange,
                    title: parentMarker
                        ? t('newMap.titleMarker')
                        : t('newMap.title'),
                    description: parentMarker
                        ? t('newMap.descriptionMarker', {
                              name: parentMarker.name,
                          })
                        : t('newMap.description'),
                }}
                submit={{
                    label: busy ? t('newMap.uploading') : tc('create'),
                    canSubmit: !!file && !!name.trim(),
                    pending: busy,
                }}
                cancel={{ label: tc('cancel') }}
                form={{ id: 'new-world-map-form' }}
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
                <FormField label={t('newMap.image')} required>
                    <MapFileDropzone file={file} onFile={setFile} />
                </FormField>
                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!name.trim() || flow.busy}
                        onClick={() => void entry.open('paint')}
                        className="flex-1"
                    >
                        {tt('paint')}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={!name.trim() || flow.busy}
                        onClick={() => void entry.open('generate')}
                        className="flex-1"
                    >
                        {tt('generate')}
                    </Button>
                </div>
            </FormDialog>
    );
}
