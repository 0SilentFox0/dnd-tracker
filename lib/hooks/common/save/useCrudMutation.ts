'use client';

import { useCallback } from 'react';
import {
    type QueryKey,
    useMutation,
    type UseMutationOptions,
    useQueryClient,
} from '@tanstack/react-query';

import { isContentConflict } from './useContentSave';

import { useOptionalNotify } from '@/lib/hooks/common/confirm/useNotify';
import { refusalOr } from '@/lib/utils/common/error-message';

type Options<TData, TError, TVariables, TContext> = UseMutationOptions<
    TData,
    TError,
    TVariables,
    TContext
>;

// useMutation + invalidateQueries for every key; extra onSuccess runs after invalidation
export function useCrudMutation<
    TData = unknown,
    TVariables = void,
    TError = Error,
    TContext = unknown,
>(options: {
    mutationFn: (variables: TVariables) => Promise<TData>;
    invalidateKeys?:
        | QueryKey[]
        | ((data: TData, variables: TVariables) => QueryKey[]);
    /** shown in a notice when the mutation fails; a 409 shows the server's reason instead */
    errorText?: string;
    /** mutateAsync resolves only after the invalidated queries refetched */
    awaitInvalidation?: boolean;
    /** mutations with the same scope id run one after another, so their answers arrive in order */
    scope?: Options<TData, TError, TVariables, TContext>['scope'];
    onMutate?: Options<TData, TError, TVariables, TContext>['onMutate'];
    onSuccess?: Options<TData, TError, TVariables, TContext>['onSuccess'];
    onError?: Options<TData, TError, TVariables, TContext>['onError'];
    onSettled?: Options<TData, TError, TVariables, TContext>['onSettled'];
}) {
    const queryClient = useQueryClient();

    const notify = useOptionalNotify();

    const {
        mutationFn,
        invalidateKeys = [],
        errorText,
        awaitInvalidation = false,
        scope,
        onMutate,
        onSuccess,
        onError,
        onSettled,
    } = options;

    const mutation = useMutation<TData, TError, TVariables, TContext>({
        mutationFn,
        scope,
        onMutate,
        onSuccess: async (data, variables, onMutateResult, context) => {
            const keys =
                typeof invalidateKeys === 'function'
                    ? invalidateKeys(data, variables)
                    : invalidateKeys;

            const invalidations = Promise.all(
                keys.map((key) =>
                    queryClient.invalidateQueries({ queryKey: key })
                )
            );

            if (awaitInvalidation) await invalidations;
            else void invalidations;

            onSuccess?.(data, variables, onMutateResult, context);
        },
        onError: (error, variables, onMutateResult, context) => {
            onError?.(error, variables, onMutateResult, context);

            // a conflict has its own question, see useContentSave
            if (errorText && !isContentConflict(error))
                notify(refusalOr(error, errorText));
        },
        onSettled,
    });

    const { mutateAsync } = mutation;

    // resolves false on failure instead of rejecting — the error is already in state (and notified with errorText)
    const mutateOk = useCallback(
        (variables: TVariables) =>
            mutateAsync(variables).then(
                () => true,
                () => false
            ),
        [mutateAsync]
    );

    return { ...mutation, mutateOk };
}
