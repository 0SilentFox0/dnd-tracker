'use client';

import { useCallback, useRef, useState } from 'react';

import { ApiError } from '@/lib/api/client';

/**
 * True when the server surely did not take the request. Without an answer, or with one from the gateway, it may
 * still be running.
 */
export const isRefused = (error: unknown) => error instanceof ApiError && error.status < 502;

export const isConflict = (error: unknown) => error instanceof ApiError && error.status === 409;

export interface ManualWrite<TVersion, TResult> {
    /** `saveId` lets the server know a save it has already taken. */
    send(expected: TVersion & { saveId: string }): Promise<TResult>;
    /** Puts the answer into the editor and names the versions it left. */
    accept(result: TResult): Partial<TVersion>;
    /** False for a write that must not be sent again behind the user's back. */
    repeats?: boolean;
    /**
     * For a server that does not know `saveId`: reads what is stored and returns it when it is what this write sent.
     * A write with it is never sent again; a 409 asks it whether the save that lost its answer got through.
     */
    landed?(): Promise<TResult | null>;
}

interface Lost {
    resend?(): Promise<unknown>;
    /** Takes the write as saved if it turns out to be stored. */
    adopt?(): Promise<boolean>;
}

/**
 * Manual saving of one document: writes run one at a time, each from the versions the one before it left. The
 * versions never follow a refetch, so a change made elsewhere stays a conflict until `rebase`. A save whose answer
 * got lost is not doubled and is not a conflict with itself. The draft and its "dirty" belong to the editor.
 */
export function useManualSave<TVersion extends object>(opened: TVersion) {
    const versions = useRef(opened);

    const queue = useRef<Promise<unknown>>(Promise.resolve());

    const lost = useRef<Lost | null>(null);

    const [conflict, setConflict] = useState(false);

    const save = useCallback(<TResult>(write: ManualWrite<TVersion, TResult>): Promise<TResult> => {
        const { send, accept, landed, repeats = true } = write;

        const saveId = crypto.randomUUID();

        const commit = (result: TResult) => {
            lost.current = null;
            versions.current = { ...versions.current, ...accept(result) };
            setConflict(false);

            return result;
        };

        const adopt = async () => {
            const stored = await landed?.();

            if (stored) commit(stored);

            return !!stored;
        };

        const attempt = async (): Promise<TResult> => {
            const earlier = lost.current;

            let result: TResult;

            try {
                result = await send({ ...versions.current, saveId });
            } catch (error) {
                if (isConflict(error) && landed) {
                    const own = await landed();

                    if (own) return commit(own);

                    if (await earlier?.adopt?.()) return attempt();
                }

                const unanswered: Lost = landed ? { adopt } : { resend: attempt };

                lost.current = repeats && !isRefused(error) ? unanswered : null;
                setConflict(isConflict(error));

                throw error;
            }

            return commit(result);
        };

        const run = queue.current.then(async () => {
            await lost.current?.resend?.().catch((error: unknown) => {
                if (!isRefused(error)) throw error;
            });

            return attempt();
        });

        queue.current = run.catch(() => undefined);

        return run;
    }, []);

    /** Makes the versions the user has just chosen to write over the base of the next save. */
    const rebase = useCallback((stored: Partial<TVersion>) => {
        versions.current = { ...versions.current, ...stored };
        lost.current = null;
        setConflict(false);
    }, []);

    return { save, rebase, conflict };
}
