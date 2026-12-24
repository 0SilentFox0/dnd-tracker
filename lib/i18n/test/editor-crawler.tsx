import {
    type ComponentType,
    createContext,
    type ReactElement,
    type ReactNode,
    useContext,
} from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type {
    SelectOption,
    SelectOptionGroup,
} from '@/components/ui/select-field';

type Tree = Record<string, unknown>;

interface Control {
    /** The id without its path: a control of the same name and options is tried once per context */
    name: string;
    choices: readonly string[];
    pick: (choice: string) => void;
}

const session = {
    texts: {} as Tree,
    /** Key -> the first state that read it */
    reads: new Map<string, string>(),
    state: '',
    controls: [] as Control[],
};

export const readKey = (tree: Tree, key: string): unknown =>
    key
        .split('.')
        .reduce<unknown>(
            (node, part) => (node as Tree | undefined)?.[part],
            tree
        );

/** `useTranslations` that notes every key it is asked for */
export function recordingT(namespace?: string) {
    const full = (key: string) => (namespace ? `${namespace}.${key}` : key);

    const t = (key: string) => {
        const path = full(key);

        if (!session.reads.has(path)) session.reads.set(path, session.state);

        return path;
    };

    return Object.assign(t, {
        rich: t,
        markup: t,
        raw: (key: string) => readKey(session.texts, t(key)),
        has: (key: string) => readKey(session.texts, full(key)) !== undefined,
    });
}

/** 0: the card under test, 1: the add and remove buttons of its lists, 2: cards that have their own crawl */
const Depth = createContext(0);

const nameOf = (id = '') => id.split('.').at(-1)!.replace(/^\d+$/, '#');

function useControl(maxDepth: number, control: Control | null) {
    if (useContext(Depth) <= maxDepth && control)
        session.controls.push(control);

    return null;
}

export const FakeSelect = ({
    id,
    options = [],
    groups = [],
    onValueChange,
}: {
    id?: string;
    options?: SelectOption[];
    groups?: SelectOptionGroup[];
    onValueChange: (v: string) => void;
}) =>
    useControl(0, {
        name: nameOf(id),
        choices: [...options, ...groups.flatMap((g) => g.options)].map(
            (o) => o.value
        ),
        pick: onValueChange,
    });

export const FakeToggle = ({
    id,
    onCheckedChange,
}: {
    id?: string;
    onCheckedChange?: (on: boolean) => void;
}) =>
    useControl(0, {
        name: nameOf(id?.replace(/\.on$/, '')),
        choices: ['on', 'off'],
        pick: (c) => onCheckedChange?.(c === 'on'),
    });

export const FakeInput = ({
    id,
    onChange,
}: {
    id?: string;
    onChange?: (e: { target: { value: string } }) => void;
}) =>
    useControl(0, {
        name: nameOf(id),
        choices: ['3'],
        pick: (value) => onChange?.({ target: { value } }),
    });

export function FakeButton({
    children,
    disabled,
    onClick,
    ...rest
}: {
    children?: ReactNode;
    disabled?: boolean;
    onClick?: () => void;
    'aria-label'?: string;
}) {
    const text = typeof children === 'string' ? children : undefined;

    useControl(
        1,
        disabled || !onClick
            ? null
            : {
                  name: `button ${text ?? rest['aria-label'] ?? ''}`,
                  choices: ['click'],
                  pick: onClick,
              }
    );

    return children;
}

export const FakeDisclosure = ({
    summary,
    children,
}: {
    summary: ReactNode;
    children: ReactNode;
}) => (
    <>
        {summary}
        {children}
    </>
);

export function nested<P extends object>(Inner: ComponentType<P>) {
    return function Nested(props: P & { renderCard: (a: never) => ReactNode }) {
        const depth = useContext(Depth);

        return (
            <Depth.Provider value={depth + 1}>
                <Inner
                    {...props}
                    renderCard={(args: never) => (
                        <Depth.Provider value={depth + 2}>
                            {props.renderCard(args)}
                        </Depth.Provider>
                    )}
                />
            </Depth.Provider>
        );
    };
}

interface Crawl<S> {
    /** Texts of the page: decides what `t.has` answers */
    texts: Tree;
    start: readonly S[];
    /** States of one context share their controls: each is tried once in it */
    context: (state: S) => string;
    render: (state: S, onChange: (next: S) => void) => ReactElement;
}

/** Renders every state one change away from a known one, until no control is new. */
export function crawlEditor<S>({ texts, start, context, render }: Crawl<S>) {
    session.texts = texts;
    session.reads = new Map();

    const seen = new Set<string>();

    const contexts = new Set<string>();

    const tried = new Set<string>();

    const queue = [...start];

    while (queue.length) {
        const state = queue.pop()!;

        const id = JSON.stringify(state);

        if (seen.has(id)) continue;

        seen.add(id);
        contexts.add(context(state));
        session.state = id;
        session.controls = [];
        renderToStaticMarkup(render(state, (next) => queue.push(next)));

        for (const { name, choices, pick } of session.controls) {
            const control = `${context(state)}|${name}|${choices.join()}`;

            if (tried.has(control)) continue;

            tried.add(control);
            choices.forEach(pick);
        }
    }

    return { reads: session.reads, contexts };
}
