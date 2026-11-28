'use client';

import { useMutation } from '@tanstack/react-query';

import { deleteAccount } from '@/lib/api/account';
import { ApiError } from '@/lib/api/client';
import { accountKeys } from '@/lib/hooks/account/keys';
import { createClient } from '@/lib/supabase/client';

export function useDeleteAccount() {
    const mutation = useMutation({
        mutationKey: accountKeys.delete,
        mutationFn: (email: string) => deleteAccount(email),
        onSuccess: async () => {
            await createClient()
                .auth.signOut({ scope: 'local' })
                .catch(() => undefined);
            window.location.assign('/');
        },
    });

    return {
        remove: (email: string) => mutation.mutateAsync(email).catch(() => {}),
        reset: mutation.reset,
        isPending: mutation.isPending,
        error: mutation.error,
        isBlocked:
            mutation.error instanceof ApiError && mutation.error.status === 409,
    };
}
