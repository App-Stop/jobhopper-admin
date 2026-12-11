// Display rules for GET /admin/transactions (payments and refunds).

// Backend TRANSACTION_DISPLAY_STATUSES: the one payment status to show.
// The backend derives it from type, status and escrowStatus; never combine those here.
export const DISPLAY_STATUS = {
  success: { label: 'Success', modifier: 'active' },
  pending: { label: 'Pending', modifier: 'pending' },
  partially_refunded: { label: 'Partially refunded', modifier: 'inactive' },
  refunded: { label: 'Refunded', modifier: 'inactive' },
  failed: { label: 'Failed', modifier: 'suspended' },
}

// Backend escrow statuses.
export const ESCROW_STATUS = {
  pending: { label: 'Pending', modifier: 'pending' },
  held: { label: 'Held', modifier: 'pending' },
  released: { label: 'Released', modifier: 'active' },
  refunded: { label: 'Refunded', modifier: 'inactive' },
  partially_refunded: { label: 'Partially refunded', modifier: 'inactive' },
  failed: { label: 'Failed', modifier: 'suspended' },
}

export const TABS = ['All', 'Payments', 'Refunds']

const TAB_TYPE = { Payments: 'payment', Refunds: 'refund' }

// The `type` query value for a tab; '' (no filter) for All.
export const tabType = (tab) => TAB_TYPE[tab] || ''

// `counts` follows every filter except `type`, so each tab keeps its number.
export const tabCount = (tab, counts = {}) => {
  const payment = counts.payment || 0
  const refund = counts.refund || 0
  if (tab === 'Payments') return payment
  if (tab === 'Refunds') return refund
  return payment + refund
}

export const typeLabel = (type) => (type === 'refund' ? 'Refund' : type === 'payment' ? 'Payment' : '—')

/**
 * What a revenue column shows for a row. Revenue comes from `row.revenue`, never from the
 * top-level fees (those are what the customer was charged).
 * `field` is `platformFee`, `priorityFee` (the ASAP fee) or `total`.
 * Returns { kind: 'money', value } for earned revenue, { kind: 'pending' } while the money is held,
 * or { kind: 'none' }.
 */
export const revenueCell = (row, field) => {
  const state = row?.revenue?.state
  if (state === 'earned') return { kind: 'money', value: row.revenue[field] ?? 0 }
  if (state === 'pending') return { kind: 'pending' }
  return { kind: 'none' }
}

export const REVENUE_STATE = {
  earned: { label: 'Earned', modifier: 'active' },
  pending: { label: 'Not earned yet', modifier: 'pending' }, // backend value stays `pending`
  none: { label: 'No revenue', modifier: 'inactive' },
}

// One-line explanation of a record's revenue state, for the detail view.
export const revenueExplanation = (tx) => {
  const state = tx?.revenue?.state
  if (state === 'earned') return 'The platform keeps the platform fee and the ASAP fee from this payment.'
  if (state === 'pending') return 'The customer has paid but the job is not finished. The money is still held, so there is no revenue yet.'
  if (tx?.type === 'refund') return 'Refunds are money returned to the customer, not revenue.'
  return 'This payment was refunded in full or did not succeed, so it earns no revenue.'
}
