'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useChat } from '@ai-sdk/react';
import type { UIMessage } from 'ai';

import { type ChatRun, useChatRecovery } from './useChatRecovery';

import { cancelAiRun, createAiChatTransport } from '@/lib/api/ai';
import { fromJson } from '@/lib/utils/common/records/json';
import type {
    AiChatMessage,
    AiFocus,
    AiThread,
    AssistantSessionContext,
} from '@/types/ai';
import type { ReceiptDto } from '@/types/assistant';

interface Params {
    campaignId: string;
    thread: AiThread;
    initialMessages: AiChatMessage[];
    getFocus: () => AiFocus | undefined;
    onFinish?: () => void;
    getSessionContext?: () => AssistantSessionContext;
    onReceipt?: (receipt: ReceiptDto) => Promise<void>;
}

export function useAiChat({
    campaignId,
    thread,
    initialMessages,
    getFocus,
    getSessionContext,
    onReceipt,
    onFinish,
}: Params) {
    const t = useTranslations('ai');

    const focusRef = useRef(getFocus);

    const contextRef = useRef(getSessionContext);

    useEffect(() => {
        contextRef.current = getSessionContext;
    }, [getSessionContext]);

    const runRef = useRef<ChatRun>({
        activeRequest: null,
        sending: false,
        localStream: false,
        epoch: 0,
        leaseUntil: 0,
        uncertain: false,
    });

    const streamOk = useRef(false);

    useEffect(() => {
        focusRef.current = getFocus;
    }, [getFocus]);

    const transport = useMemo(
        () =>
            createAiChatTransport(
                campaignId,
                thread.id,
                () => focusRef.current(),
                () => contextRef.current?.() ?? { sourceNoteKeys: [] }
            ),
        [campaignId, thread.id]
    );

    const chat = useChat({
        id: thread.id,
        messages: fromJson<UIMessage[]>(initialMessages),
        transport,
        onFinish: ({ isAbort, isDisconnect, isError }) => {
            streamOk.current = !isAbort && !isDisconnect && !isError;
        },
    });

    const { recover, recovering, blockedUntil, error, setError } =
        useChatRecovery({
            campaignId,
            threadId: thread.id,
            runRef,
            setMessages: chat.setMessages,
            onReceipt,
            t,
        });

    const send = async (text: string) => {
        const run = runRef.current;

        if (run.sending) return;

        if (run.leaseUntil > Date.now() || run.uncertain) {
            setError(new Error(t('chat.leaseBlocked')));

            return;
        }

        run.sending = true;
        run.localStream = true;
        streamOk.current = false;
        run.epoch++;

        const requestId = crypto.randomUUID();

        run.activeRequest = requestId;
        try {
            await chat.sendMessage({
                id: requestId,
                role: 'user',
                parts: [{ type: 'text', text }],
            });
        } finally {
            run.localStream = false;
            run.sending = false;

            if (streamOk.current)
                await recover({ statusOnly: true, afterStream: true });
            else await recover();

            onFinish?.();
        }
    };

    const stop = async () => {
        const run = runRef.current;

        const requestId = run.activeRequest;

        await chat.stop();
        run.localStream = false;

        if (requestId) {
            try {
                await cancelAiRun(campaignId, thread.id, requestId);
            } catch {
                setError(new Error(t('chat.stopFailed')));
            }
        }

        await recover();
    };

    return {
        blockedUntil,
        messages: chat.messages,
        send,
        stop,
        recover: () => recover(),
        status: recovering ? ('streaming' as const) : chat.status,
        error: error ?? chat.error,
    };
}
