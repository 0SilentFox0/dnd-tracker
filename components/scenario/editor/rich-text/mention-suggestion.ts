import type { ComponentProps } from 'react';
import type {
    MentionNodeAttrs,
    MentionOptions,
} from '@tiptap/extension-mention';
import { PluginKey } from '@tiptap/pm/state';
import { ReactRenderer } from '@tiptap/react';
import {
    exitSuggestion,
    type SuggestionKeyDownProps,
    type SuggestionProps,
} from '@tiptap/suggestion';

import { MentionList, type MentionListHandle } from './MentionList';

import type { MentionOption } from '@/types/campaign/scenario';

const LIST_WIDTH = 288;

const LIST_HEIGHT = 288;

const GAP = 6;

type Props = SuggestionProps<MentionOption, MentionNodeAttrs>;

export const MENTION_SUGGESTION_KEY = new PluginKey<{ active: boolean }>(
    'mentionSuggestion'
);

export function mentionSuggestion(
    search: (q: string) => Promise<MentionOption[]>
): MentionOptions['suggestion'] {
    return {
        char: '@',
        pluginKey: MENTION_SUGGESTION_KEY,
        items: ({ query }) => search(query),
        render: () => {
            let renderer: ReactRenderer<
                MentionListHandle,
                ComponentProps<typeof MentionList>
            > | null = null;

            const place = (props: Props) => {
                const el = renderer?.element as HTMLElement | undefined;

                if (!el) return;

                let rect: { left: number; top: number; bottom: number } | null =
                    props.clientRect?.() ?? null;

                if (!rect) {
                    try {
                        rect = props.editor.view.coordsAtPos(props.range.to);
                    } catch {
                        return;
                    }
                }

                const width = el.offsetWidth || LIST_WIDTH;

                const height = el.offsetHeight || LIST_HEIGHT;

                const below = rect.bottom + GAP;

                const top =
                    below + height > window.innerHeight &&
                    rect.top - GAP - height >= 0
                        ? rect.top - GAP - height
                        : below;

                Object.assign(el.style, {
                    position: 'fixed',
                    left: `${Math.max(0, Math.min(rect.left, window.innerWidth - width - GAP))}px`,
                    top: `${Math.max(0, Math.min(top, window.innerHeight - height))}px`,
                    zIndex: '60',
                });
            };

            const placeMeasured = (props: Props) => {
                place(props);
                requestAnimationFrame(() => {
                    if (renderer) place(props);
                });
            };

            const close = () => {
                renderer?.element.remove();
                renderer?.destroy();
                renderer = null;
            };

            const escape =
                ({ editor }: Props) =>
                (event: KeyboardEvent) => {
                    if (!editor.view.dom?.contains(event.target as Node)) return;

                    event.preventDefault();
                    event.stopPropagation();
                    close();
                    exitSuggestion(editor.view, MENTION_SUGGESTION_KEY);
                };

            return {
                onStart: (props) => {
                    const created = new ReactRenderer<
                        MentionListHandle,
                        ComponentProps<typeof MentionList>
                    >(MentionList, {
                        props: { ...props, onEscape: escape(props) },
                        editor: props.editor,
                    });

                    renderer = created;
                    document.body.appendChild(created.element);
                    placeMeasured(props);
                },
                onUpdate: (props) => {
                    renderer?.updateProps(props);
                    placeMeasured(props);
                },
                onKeyDown: ({ event }: SuggestionKeyDownProps) => {
                    if (event.key === 'Escape') {
                        close();

                        return true;
                    }

                    return renderer?.ref?.onKeyDown(event) ?? false;
                },
                onExit: close,
            };
        },
    };
}
