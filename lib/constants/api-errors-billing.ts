export const BILLING_API_ERRORS = {
    PLAN_LIMIT: 'errors.planLimit',
    PLAN_FEATURE: 'errors.planFeature',
    BILLING_NOT_CONFIGURED: 'errors.billingNotConfigured',
    BILLING_ALREADY_SUBSCRIBED: 'errors.billingAlreadySubscribed',
    BILLING_WEBHOOK_INVALID: 'errors.billingWebhookInvalid',
    BILLING_CANCEL_FAILED: 'errors.billingCancelFailed',
} as const;
