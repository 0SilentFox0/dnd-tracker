import type { SlideMenuActions } from '../menu/slide-menu-items';
import { AddSlidesMenu } from './AddSlidesMenu';
import { SlideFilmstrip } from './SlideFilmstrip';
import { SlidePager } from './SlidePager';

import type { useDeckEditor, useDeckWorkspace } from '@/lib/hooks/show';

export interface DeckFilmstripProps {
    campaignId: string;
    editor: ReturnType<typeof useDeckEditor>;
    workspace: ReturnType<typeof useDeckWorkspace>;
    menu: SlideMenuActions;
    wide: boolean;
    onOpen(id: string): void;
}

export function DeckFilmstrip({
    campaignId,
    editor: { draft, dispatch, upload },
    workspace,
    menu,
    wide,
    onOpen,
}: DeckFilmstripProps) {
    return (
        <SlideFilmstrip
            orientation={wide ? 'vertical' : 'horizontal'}
            slides={draft.slides}
            selectedId={workspace.selectedId}
            actions={{
                select: workspace.select,
                open: onOpen,
                dispatch,
                remove: workspace.removeWithUndo,
                menu,
            }}
            add={
                <AddSlidesMenu
                    campaignId={campaignId}
                    upload={upload}
                    count={draft.slides.length}
                    onTextAdded={onOpen}
                    compact={!wide}
                />
            }
            footer={
                wide && workspace.selected ? (
                    <SlidePager
                        index={workspace.index}
                        count={draft.slides.length}
                        onStep={workspace.step}
                    />
                ) : undefined
            }
        />
    );
}
