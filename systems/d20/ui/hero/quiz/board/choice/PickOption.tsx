'use client';

import { type KeyboardEvent, type ReactNode, useRef } from 'react';
import { Check } from 'lucide-react';

import { EntityIcon } from '@/components/common/entity/images/EntityIcon';
import { HudButton } from '@/components/hud';

export interface PickRow {
    id: string;
    name: string;
    icon?: string | null;
    facts?: ReactNode;
    lead?: string;
    /** the reader has more to say than the row itself */
    more?: boolean;
    note?: string;
    locked?: boolean;
    /** the hero has it already, a pick would be wasted */
    owned?: boolean;
}

export interface PickActions {
    toggle: (id: string) => void;
    show: (id: string) => void;
    hover: (id: string | null) => void;
}

interface PickOptionProps {
    row: PickRow;
    id: string;
    state: {
        checked: boolean;
        blocked: boolean;
        shown: boolean;
        /** the one row of the list that Tab reaches */
        isStop: boolean;
    };
    actions: PickActions;
    onKeyDown: (e: KeyboardEvent) => void;
}

export function PickOption({
    row,
    id,
    state,
    actions,
    onKeyDown,
}: PickOptionProps) {
    const pressed = useRef(false);

    return (
        <HudButton
            role="option"
            aria-selected={state.checked}
            aria-disabled={state.blocked || undefined}
            aria-labelledby={`${id}-name`}
            aria-describedby={`${id}-text`}
            tabIndex={state.isStop ? 0 : -1}
            className="quiz-pick"
            data-shown={state.shown || undefined}
            onPointerEnter={(e) =>
                e.pointerType === 'mouse' && actions.hover(row.id)
            }
            onPointerLeave={() => actions.hover(null)}
            // a text that opens on press could cover the row before the click lands
            onPointerDown={() => {
                pressed.current = true;
            }}
            onFocus={() => {
                if (!pressed.current) actions.show(row.id);

                pressed.current = false;
            }}
            onClick={() => {
                pressed.current = false;
                actions.show(row.id);

                if (!state.blocked) actions.toggle(row.id);
            }}
            onKeyDown={onKeyDown}
        >
            {row.icon !== undefined && (
                <EntityIcon
                    src={row.icon}
                    name={row.name}
                    size={96}
                    className="quiz-thumb"
                />
            )}
            <span className="quiz-pick-text">
                <span id={`${id}-name`} className="quiz-pick-name hud-sc">
                    {row.name}
                </span>
                <span id={`${id}-text`} className="quiz-pick-about">
                    {row.facts}
                    {row.lead && (
                        <span className="quiz-pick-lead">{row.lead}</span>
                    )}
                    {row.note && (
                        <span
                            className="quiz-pick-note"
                            data-locked={row.locked || row.owned || undefined}
                        >
                            {row.note}
                        </span>
                    )}
                </span>
            </span>
            {state.checked && <Check className="quiz-pick-mark" aria-hidden />}
        </HudButton>
    );
}
