'use client';

import {
    type RefObject,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import type { useTranslations } from 'next-intl';
import type { UIMessage } from 'ai';

import {
    freshestLease,
    hasUncertainEffects,
    recoveryMessages,
} from './recovery-state';

import { getAiRunRecovery } from '@/lib/api/ai';
import { ASSISTANT_POLLING } from '@/lib/hooks/ai/assistant/polling';
import { useExpiry, usePageHidden } from '@/lib/hooks/common';
import { fromJson } from '@/lib/utils/common/records/json';
import type { ReceiptDto } from '@/types/assistant';

/** What the current run holds; read and written by both the sender and the recovery */
export interface ChatRun {
    activeRequest: string | null;
    sending: boolean;
    localStream: boolean;
    epoch: number;
    leaseUntil: number;
    uncertain: boolean;
}

interface Params {
    campaignId: string;
    threadId: string;
    runRef: RefObject<ChatRun>;
    setMessages: (messages: UIMessage[]) => void;
    onReceipt?: (receipt: ReceiptDto) => Promise<void>;
    t: ReturnType<typeof useTranslations<'ai'>>;
}

interface RecoverOptions {
    statusOnly?: boolean;
    afterStream?: boolean;
}

type Recover = (options?: RecoverOptions) => Promise<void>;

function useRecoveryPolling(active: boolean, recover: Recover) {
    useEffect(() => {
        if (!active) return;

        let delay: number = ASSISTANT_POLLING.recoveryMs;

        let timer: ReturnType<typeof setTimeout> | undefined;

        let cancelled = false;

        const tick = () => {
            timer = setTimeout(async () => {
                await recover({ statusOnly: true });

                delay = Math.min(delay * 2, ASSISTANT_POLLING.recoveryMaxMs);

                if (!cancelled) tick();
            }, delay);
        };

        tick();

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [active, recover]);
}

export function useChatRecovery({
    campaignId,
    threadId,
    runRef,
    setMessages,
    onReceipt,
    t,
}: Params) {
    const receiptRef = useRef(onReceipt);

    const tRef = useRef(t);

    useEffect(() => {
        receiptRef.current = onReceipt;
        tRef.current = t;
    }, [onReceipt, t]);

    const [lease, setLease] = useState<string | null>(null);

    const leaseExpired = useExpiry(lease);

    const hidden = usePageHidden();

    const [recovering, setRecovering] = useState(false);

    const [error, setError] = useState<Error>();

    const recover = useCallback(
        async function recoverRuns(options?: RecoverOptions): Promise<void> {
            const run = runRef.current;

            if (run.localStream) return;

            const snapshotEpoch = run.epoch;

            const statusOnly = options?.statusOnly ?? false;

            try {
                const state = await (statusOnly
                    ? getAiRunRecovery(campaignId, threadId, undefined, {
                          statusOnly,
                      })
                    : getAiRunRecovery(campaignId, threadId));

                if (snapshotEpoch !== run.epoch || run.localStream) return;

                if (
                    statusOnly &&
                    !options?.afterStream &&
                    !state.runs.some((r) => r.status === 'running')
                )
                    return recoverRuns();

                for (const receipt of state.receipts) {
                    const result = receipt.result;

                    if (
                        result &&
                        typeof result === 'object' &&
                        'affected' in result &&
                        Array.isArray(result.affected)
                    )
                        await receiptRef.current?.(receipt as ReceiptDto);
                }

                const running = state.runs.find((r) => r.status === 'running');

                const lease = freshestLease(state);

                run.leaseUntil = lease ? Date.parse(lease.expiresAt) : 0;
                run.uncertain = hasUncertainEffects(state);
                setLease(lease?.expiresAt ?? null);
                run.activeRequest = running?.requestId ?? null;
                run.sending = !!running;
                setRecovering(!!running);

                if (statusOnly) {
                    setError(undefined);

                    return;
                }

                const { receipts, pending } = recoveryMessages(state, {
                    t: tRef.current,
                    campaignId,
                });

                setMessages([
                    ...fromJson<UIMessage[]>(state.messages ?? []),
                    ...receipts,
                    ...pending,
                ]);
                setError(undefined);
            } catch {
                setError(new Error(tRef.current('chat.recoverFailed')));
            }
        },
        [campaignId, threadId, runRef, setMessages]
    );

    useEffect(() => {
        void recover();

        const onReconnect = () => void recover();

        window.addEventListener('online', onReconnect);

        return () => window.removeEventListener('online', onReconnect);
    }, [recover]);

    useRecoveryPolling(recovering && !hidden, recover);

    return {
        recover,
        recovering,
        blockedUntil: leaseExpired ? null : lease,
        error,
        setError,
    };
}
