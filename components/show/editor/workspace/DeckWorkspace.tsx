import { useTranslations } from 'next-intl';
import { Images } from 'lucide-react';

import { DeckFilmstrip, type DeckFilmstripProps } from './DeckFilmstrip';
import { SlideCanvas } from './SlideCanvas';
import { SlideInspector } from './SlideInspector';

import { EmptyState } from '@/components/common/states';
import type { LayerEditing } from '@/lib/hooks/show';

export function DeckWorkspace({
    layerEdit,
    ...strip
}: DeckFilmstripProps & { layerEdit: LayerEditing }) {
    const t = useTranslations('show');

    const { campaignId, editor, workspace, menu, wide } = strip;

    const { selected, index } = workspace;

    return (
        <>
            <div className="grid gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[11rem_minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)]">
                {wide && (
                    <div className="h-full min-h-0">
                        <DeckFilmstrip {...strip} />
                    </div>
                )}
                {selected ? (
                    <SlideCanvas
                        slide={selected}
                        index={index}
                        count={editor.draft.slides.length}
                        onStep={workspace.step}
                        edit={wide ? layerEdit : undefined}
                        wide={wide}
                    />
                ) : (
                    <EmptyState
                        icon={Images}
                        title={t('deckEditor.emptyTitle')}
                        description={t('deckEditor.emptyDescription')}
                    />
                )}
                {wide && (
                    <aside className="ds-panel h-full min-h-0 overflow-y-auto rounded-xl p-3">
                        <SlideInspector
                            campaignId={campaignId}
                            slide={selected ? { slide: selected, index } : null}
                            revision={editor.revision}
                            actions={{
                                dispatch: editor.dispatch,
                                close: () => undefined,
                                menu: {
                                    ...menu,
                                    remove: workspace.removeWithUndo,
                                },
                                layers: layerEdit,
                            }}
                            variant="panel"
                        />
                    </aside>
                )}
            </div>
            {!wide && <DeckFilmstrip {...strip} />}
        </>
    );
}
