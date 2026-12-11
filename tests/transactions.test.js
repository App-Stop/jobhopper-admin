import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DISPLAY_STATUS, REVENUE_STATE, revenueCell, revenueExplanation, tabCount, tabType, typeLabel } from '../src/utils/transactions.js'

test('tabs map to the type filter', () => {
  assert.equal(tabType('All'), '')
  assert.equal(tabType('Payments'), 'payment')
  assert.equal(tabType('Refunds'), 'refund')
  assert.equal(tabType('Unknown'), '')
})

test('tab numbers come from counts, All being payments plus refunds', () => {
  const counts = { payment: 50, refund: 7 }
  assert.equal(tabCount('All', counts), 57)
  assert.equal(tabCount('Payments', counts), 50)
  assert.equal(tabCount('Refunds', counts), 7)
  assert.equal(tabCount('All', undefined), 0)
  assert.equal(tabCount('Refunds', { payment: 3 }), 0)
})

test('revenue columns read row.revenue, not the charged fees', () => {
  const earned = { platformFee: 5, priorityFee: 15, revenue: { state: 'earned', platformFee: 5, priorityFee: 15, total: 20 } }
  assert.deepEqual(revenueCell(earned, 'platformFee'), { kind: 'money', value: 5 })
  assert.deepEqual(revenueCell(earned, 'priorityFee'), { kind: 'money', value: 15 })
  assert.deepEqual(revenueCell(earned, 'total'), { kind: 'money', value: 20 })

  // A held payment shows a charged fee at the top level but has no revenue yet.
  const held = { platformFee: 5, priorityFee: 15, revenue: { state: 'pending', platformFee: 0, priorityFee: 0, total: 0 } }
  assert.deepEqual(revenueCell(held, 'platformFee'), { kind: 'pending' })

  assert.deepEqual(revenueCell({ revenue: { state: 'none' } }, 'total'), { kind: 'none' })
  assert.deepEqual(revenueCell({}, 'total'), { kind: 'none' })
})

test('earned revenue with a missing amount shows zero', () => {
  assert.deepEqual(revenueCell({ revenue: { state: 'earned', platformFee: 5 } }, 'priorityFee'), { kind: 'money', value: 0 })
})

test('type labels and revenue explanations', () => {
  assert.equal(typeLabel('payment'), 'Payment')
  assert.equal(typeLabel('refund'), 'Refund')
  assert.equal(typeLabel(undefined), '—')
  assert.match(revenueExplanation({ type: 'refund', revenue: { state: 'none' } }), /not revenue/)
  assert.match(revenueExplanation({ type: 'payment', revenue: { state: 'none' } }), /refunded in full/)
  assert.match(revenueExplanation({ type: 'payment', revenue: { state: 'pending' } }), /held/)
})

test('every display status has a label and a modifier', () => {
  for (const value of ['success', 'pending', 'partially_refunded', 'refunded', 'failed']) {
    assert.equal(typeof DISPLAY_STATUS[value]?.label, 'string', value)
    assert.equal(typeof DISPLAY_STATUS[value]?.modifier, 'string', value)
  }
})

test('revenue pending reads differently from payment pending', () => {
  assert.equal(REVENUE_STATE.pending.label, 'Not earned yet')
  assert.notEqual(REVENUE_STATE.pending.label, DISPLAY_STATUS.pending.label)
})
