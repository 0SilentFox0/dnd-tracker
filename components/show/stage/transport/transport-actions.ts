export type TransportActions = Record<
    'prev' | 'next' | 'curtain' | 'end',
    () => void
>;
