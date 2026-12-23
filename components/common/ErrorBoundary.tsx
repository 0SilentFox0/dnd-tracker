'use client';

import { Component, Fragment, type ReactNode } from 'react';

interface Props {
    /** A new value clears the failure and mounts the children again. */
    resetKey: string;
    fallback?: (retry: () => void) => ReactNode;
    onError?: () => void;
    children: ReactNode;
}

interface State {
    failed: boolean;
    key: string;
    attempt: number;
}

/** Local boundary: a crash replaces only its children. React itself logs the caught error once. */
export class ErrorBoundary extends Component<Props, State> {
    state: State = { failed: false, key: this.props.resetKey, attempt: 0 };

    static getDerivedStateFromError(): Partial<State> {
        return { failed: true };
    }

    static getDerivedStateFromProps(
        props: Props,
        state: State
    ): Partial<State> | null {
        return props.resetKey === state.key
            ? null
            : { key: props.resetKey, failed: false };
    }

    componentDidCatch() {
        this.props.onError?.();
    }

    retry = () =>
        this.setState(({ attempt }) => ({
            failed: false,
            attempt: attempt + 1,
        }));

    render() {
        const { failed, attempt } = this.state;

        if (failed) return this.props.fallback?.(this.retry) ?? null;

        return <Fragment key={attempt}>{this.props.children}</Fragment>;
    }
}
