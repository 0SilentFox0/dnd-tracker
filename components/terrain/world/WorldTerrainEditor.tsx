'use client';

import { type ComponentType, useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { createFxTool } from './FxTool';
import { GenerateWorldDialog, type GenerateWorldDialogProps } from './GenerateWorldDialog';
import { createLabelTool } from './LabelTool';
import { createPathTool } from './PathTool';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { TerrainEditor, type TerrainEditorMount } from '@/components/terrain/editor/TerrainEditor';
import { LabeledInput } from '@/components/ui/labeled-input';
import type { useWorldTerrainFlow } from '@/lib/hooks/terrain';

type Flow = ReturnType<typeof useWorldTerrainFlow>;

interface Props {
    flow: Flow;
    GenerateDialog?: ComponentType<GenerateWorldDialogProps>;
    /** Extra tools and panels contributed by a mode (e.g. locations). */
    mountExtras?: Pick<TerrainEditorMount, 'extraTools' | 'panels'>;
}

function useTextPrompt() {
    const [open, setOpen] = useState(false);

    const resolver = useRef<((text: string | null) => void) | null>(null);

    const request = useCallback(
        () =>
            new Promise<string | null>((resolve) => {
                resolver.current?.(null);
                resolver.current = resolve;
                setOpen(true);
            }),
        []
    );

    const settle = (text: string | null) => {
        resolver.current?.(text);
        resolver.current = null;
        setOpen(false);
    };

    return { open, request, settle };
}

export function WorldTerrainEditor({ flow, GenerateDialog = GenerateWorldDialog, mountExtras }: Props) {
    const t = useTranslations('terrain.world.label');

    const tc = useTranslations('common.actions');

    const prompt = useTextPrompt();

    const [text, setText] = useState('');

    const { editorProps } = flow;

    const [tools] = useState(() => {
        const width = (flow.size.w || 4096) / 180;

        return [
            createPathTool({ kind: 'river', width }),
            createPathTool({ kind: 'road', width: width * 0.6 }),
            createLabelTool(prompt.request),
            createFxTool('blizzard'),
            ...(mountExtras?.extraTools ?? []),
        ];
    });

    return (
        <>
            <GenerateDialog dialog={flow.dialog} size={flow.size} busy={flow.busy} />
            {editorProps && (
                <TerrainEditor
                    key={editorProps.key}
                    owner={editorProps.owner}
                    mode={editorProps.mode}
                    initialScene={editorProps.initialScene}
                    initialMasks={editorProps.initialMasks}
                    mount={{ ...editorProps.mount, extraTools: tools, panels: mountExtras?.panels }}
                    onClose={editorProps.onClose}
                />
            )}
            <FormDialog
                dialog={{
                    open: prompt.open,
                    onOpenChange: (open) => {
                        if (!open) prompt.settle(null);
                    },
                    title: t('title'),
                }}
                submit={{ label: t('add'), canSubmit: !!text.trim() }}
                cancel={{ label: tc('cancel') }}
                form={{ id: 'terrain-label-form' }}
                onSubmit={() => {
                    prompt.settle(text.trim() || null);
                    setText('');
                }}
            >
                <LabeledInput
                    label={t('text')}
                    autoFocus
                    maxLength={80}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                />
            </FormDialog>
        </>
    );
}
