import type { useTranslations } from 'next-intl';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Copy,
    CopyPlus,
    Eye,
    EyeOff,
    ImageUp,
    Play,
    Star,
    Trash2,
} from 'lucide-react';

import type { ActionsMenuItem } from '@/components/common/entity/ActionsMenu';
import type { Slide } from '@/types/media/show';

export interface SlideCoverMenu {
    coverId: string | null;
    savedIds: ReadonlySet<string>;
    toggle(id: string, isCover: boolean): void;
}

export interface SlideMenuActions {
    cover?: SlideCoverMenu;
    duplicate?(id: string): void;
    replaceImage?(id: string, file: File): void;
    startFrom?(id: string): void;
    copyTo?(id: string): void;
    toggleHidden?(id: string): void;
    remove?(id: string): void;
    move?(id: string, dir: -1 | 1): void;
}

type ShowT = ReturnType<typeof useTranslations<'show'>>;
type EditorT = ReturnType<typeof useTranslations<'showEditor'>>;

export function slideMenuItems(
    slide: Slide,
    t: ShowT,
    te: EditorT,
    actions: SlideMenuActions,
    opts: {
        vertical?: boolean;
        first?: boolean;
        last?: boolean;
        pickFile?: () => void;
    } = {}
): ActionsMenuItem[] {
    const { id } = slide;

    const items: (ActionsMenuItem | false)[] = [
        !!actions.duplicate && {
            label: te('slideMenu.duplicate'),
            icon: Copy,
            onSelect: () => actions.duplicate?.(id),
        },
        !!actions.replaceImage &&
            !!slide.imageUrl &&
            slide.kind !== 'text' && {
                label: te('slideMenu.replaceImage'),
                icon: ImageUp,
                onSelect: () => opts.pickFile?.(),
            },
        !!actions.startFrom && {
            label: te('slideMenu.startFrom'),
            icon: Play,
            onSelect: () => actions.startFrom?.(id),
        },
        !!actions.copyTo && {
            label: te('slideMenu.copyTo'),
            icon: CopyPlus,
            onSelect: () => actions.copyTo?.(id),
        },
        ...coverItems(slide, te, actions.cover),
        !!actions.toggleHidden && {
            label: te(slide.hidden ? 'slideMenu.unhide' : 'slideMenu.hide'),
            icon: slide.hidden ? Eye : EyeOff,
            onSelect: () => actions.toggleHidden?.(id),
        },
        !!actions.move && {
            label: t(opts.vertical ? 'grid.moveUp' : 'grid.moveLeft'),
            icon: opts.vertical ? ChevronUp : ChevronLeft,
            disabled: opts.first,
            onSelect: () => actions.move?.(id, -1),
        },
        !!actions.move && {
            label: t(opts.vertical ? 'grid.moveDown' : 'grid.moveRight'),
            icon: opts.vertical ? ChevronDown : ChevronRight,
            disabled: opts.last,
            onSelect: () => actions.move?.(id, 1),
        },
        !!actions.remove && {
            label: t('grid.remove'),
            icon: Trash2,
            destructive: true,
            separatorBefore: true,
            onSelect: () => actions.remove?.(id),
        },
    ];

    return items.filter((i): i is ActionsMenuItem => !!i);
}

function coverItems(
    slide: Slide,
    te: EditorT,
    cover?: SlideCoverMenu
): ActionsMenuItem[] {
    if (!cover) return [];

    const isCover = cover.coverId === slide.id;

    const blocked = slide.audience?.length
        ? 'slideMenu.coverRestricted'
        : !cover.savedIds.has(slide.id)
          ? 'slideMenu.coverUnsaved'
          : null;

    return [
        {
            label: te(
                blocked ??
                    (isCover ? 'slideMenu.clearCover' : 'slideMenu.makeCover')
            ),
            icon: Star,
            disabled: !!blocked && !isCover,
            onSelect: () => cover.toggle(slide.id, isCover),
        },
    ];
}
