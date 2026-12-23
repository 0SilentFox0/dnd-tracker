import type Stripe from 'stripe';

import 'server-only';
import { isFreshEvent } from '@/lib/server/billing/event-age';
import { sendAlert } from '@/lib/server/ops/notify';
import { logger } from '@/lib/utils/common/logger';
import type { AlertMessage } from '@/lib/utils/ops/alert-message';

type PaymentIssueEvent =
    | Stripe.ChargeDisputeCreatedEvent
    | Stripe.ChargeRefundedEvent;

const idOf = (ref: string | { id: string } | null): string | null =>
    typeof ref === 'string' ? ref : (ref?.id ?? null);

const money = (minor: number, currency: string): string =>
    `${(minor / 100).toFixed(2)} ${currency.toUpperCase()}`;

const paymentUrl = (livemode: boolean, paymentId: string | null): string =>
    `https://dashboard.stripe.com/${livemode ? '' : 'test/'}payments/${paymentId ?? ''}`;

function messageOf(event: PaymentIssueEvent): AlertMessage {
    if (event.type === 'charge.dispute.created') {
        const dispute = event.data.object;

        return {
            title: '[BILLING] payment disputed',
            severity: 'crit',
            body: [
                `Dispute: ${dispute.id}`,
                `Amount: ${money(dispute.amount, dispute.currency)}`,
                `Reason: ${dispute.reason}`,
                paymentUrl(
                    event.livemode,
                    idOf(dispute.payment_intent) ?? idOf(dispute.charge)
                ),
                'The plan was not changed.',
            ].join('\n'),
        };
    }

    const charge = event.data.object;

    return {
        title: '[BILLING] payment refunded',
        severity: 'warn',
        body: [
            `Refunded: ${money(charge.amount_refunded, charge.currency)} of ${money(charge.amount, charge.currency)}`,
            `Customer: ${idOf(charge.customer) ?? 'none'}`,
            paymentUrl(event.livemode, idOf(charge.payment_intent) ?? charge.id),
            'The plan was not changed.',
        ].join('\n'),
    };
}

/** Throws while the event is fresh and nothing was delivered, so that Stripe repeats it. */
export async function alertPaymentIssue(
    event: PaymentIssueEvent
): Promise<void> {
    const { telegram, email } = await sendAlert(messageOf(event));

    if (telegram === 'ok' || email === 'ok') return;

    const failed = telegram === 'fail' || email === 'fail';

    if (failed && isFreshEvent(event.created))
        throw new Error(`${event.type} alert was not delivered`);

    logger.error(`[billing] ${event.type}: the admin was not notified`, {
        eventId: event.id,
    });
}
