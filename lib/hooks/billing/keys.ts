export const billingKeys = {
    all: () => ['billing'] as const,
    me: () => ['billing', 'me'] as const,
};
