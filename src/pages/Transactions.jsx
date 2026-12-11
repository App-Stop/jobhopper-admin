import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Eye } from 'lucide-react'
import { AdminHeader, AdminModal, AdminTable, AdminToolbar, NameCell, Pager, RefreshButton, StatusPill } from './AdminParts'
import { apiRequest } from '../api/client'
import { initialTab } from '../navigation'
import useAdminList from '../hooks/useAdminList'
import ListFilters from './ListFilters'
import { formatDate, formatDateTime, formatMoney } from '../constants'
import {
  DISPLAY_STATUS,
  ESCROW_STATUS,
  REVENUE_STATE,
  TABS,
  revenueCell,
  revenueExplanation,
  tabCount,
  tabType,
  typeLabel,
} from '../utils/transactions'

const statusOptions = (config) => Object.entries(config).map(([value, { label }]) => ({ value, label }))

const FILTER_FIELDS = [
  { key: 'displayStatus', label: 'Payment status', multiple: true, options: statusOptions(DISPLAY_STATUS) },
  { key: 'escrowStatus', label: 'Escrow status', multiple: true, options: statusOptions(ESCROW_STATUS) },
  { key: 'from', label: 'Created from', type: 'date' },
  { key: 'to', label: 'Created to', type: 'date' },
]

// Multi-select filters arrive as arrays; the API takes comma-separated lists.
const toParams = (values) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : value]))

const DeletedBadge = () => <span className="admin-status admin-status--suspended">Deleted</span>

const PersonCell = ({ person, fallback }) => {
  if (!person) return <span className="text-muted">—</span>
  return (
    <div className="flex flex-col items-start gap-1">
      <NameCell name={person.fullName || fallback} sub={person.email || person.phone} avatarChar={person.fullName?.[0] || fallback[0]} />
      {person.isDeleted && <DeletedBadge />}
    </div>
  )
}

const RevenueValue = ({ row, field, strong = false }) => {
  const cell = revenueCell(row, field)
  if (cell.kind === 'pending') return field === 'total' ? <StatusPill status="pending" overrides={REVENUE_STATE} /> : <span className="text-muted">—</span>
  if (cell.kind === 'none') return <span className="text-muted">—</span>
  return <span className={`tabular-nums ${strong ? 'font-semibold text-primary' : ''}`}>{formatMoney(cell.value)}</span>
}

const PersonBox = ({ label, person }) => (
  <div className="admin-info-box">
    <p className="admin-info-label">{label}</p>
    {person ? (
      <>
        <p className="font-semibold text-dark-900">
          {person.fullName || '—'} {person.isDeleted && <DeletedBadge />}
        </p>
        <p className="text-[12px] text-muted">
          {[person.email, person.phone].filter(Boolean).join(' · ') || '—'}
          {person.isDeactivated && ' · Deactivated'}
        </p>
      </>
    ) : (
      <p className="text-muted">—</p>
    )}
  </div>
)

const MoneyGrid = ({ items }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
    {items.map(([label, value]) => (
      <div key={label} className="admin-info-box">
        <p className="admin-info-label">{label}</p>
        <p className="font-semibold text-dark-900 tabular-nums">{formatMoney(value)}</p>
      </div>
    ))}
  </div>
)

/**
 * Read-only list of customer payments and refunds with the platform revenue of each job
 * (GET /admin/transactions). Search, filters and pagination run on the server; `summary` adds up
 * the earned revenue of every matching payment, not just this page.
 */
const Transactions = () => {
  const [tab, setTab] = useState(() => initialTab(TABS))
  const [filters, setFilters] = useState({})
  const { rows, counts, summary, pagination, query, setQuery, page, setPage, error, loading, refresh } = useAdminList(
    '/admin/transactions',
    'transactions',
    { ...filters, type: tabType(tab) },
  )
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailError, setDetailError] = useState(null)
  const detailRequest = useRef(0)

  useEffect(() => () => { detailRequest.current++ }, [])
  const closeDetail = () => { detailRequest.current++; setSelected(null) }

  const openDetail = async (tx) => {
    const id = ++detailRequest.current
    setSelected(tx)
    setDetail(null)
    setDetailError(null)
    try {
      const res = await apiRequest(`/admin/transactions/${tx._id}`)
      if (id !== detailRequest.current) return
      if (!res?.data?._id) throw new Error('Unexpected detail response from the server.')
      setDetail(res.data)
    } catch (err) {
      if (id === detailRequest.current) setDetailError(err.message)
    }
  }

  const changeTab = (next) => { setTab(next); setPage(1) }

  const columns = [
    {
      key: 'job',
      label: 'Job',
      render: (t) => (
        <div>
          <p className="admin-cell-strong">{t.job?.jobCode || 'Job unavailable'}</p>
          {t.job?.status && <p className="admin-cell-sub"><StatusPill status={t.job.status} /></p>}
        </div>
      ),
    },
    { key: 'type', label: 'Type', render: (t) => <span className="font-semibold text-[13px]">{typeLabel(t.type)}</span> },
    { key: 'client', label: 'Client', render: (t) => <PersonCell person={t.client} fallback="Client" /> },
    { key: 'worker', label: 'Worker', render: (t) => <PersonCell person={t.worker} fallback="Worker" /> },
    { key: 'platformFee', label: 'Platform fee', align: 'right', render: (t) => <RevenueValue row={t} field="platformFee" /> },
    { key: 'priorityFee', label: 'ASAP fee', align: 'right', render: (t) => <RevenueValue row={t} field="priorityFee" /> },
    { key: 'revenue', label: 'Total revenue', align: 'right', render: (t) => <RevenueValue row={t} field="total" strong /> },
    {
      key: 'status',
      label: 'Status',
      render: (t) => (
        <div className="flex flex-col items-start gap-1">
          <StatusPill status={t.displayStatus} overrides={DISPLAY_STATUS} />
          {t.displayStatus === 'success' && t.escrowStatus && <span className="text-[12px] text-muted">Escrow: {ESCROW_STATUS[t.escrowStatus]?.label || t.escrowStatus}</span>}
        </div>
      ),
    },
    { key: 'date', label: 'Date', render: (t) => formatDate(t.createdAt) },
    {
      key: 'action',
      label: '',
      align: 'right',
      render: (t) => (
        <div className="admin-row-actions">
          <button
            type="button"
            className="admin-row-open"
            aria-label={`View ${typeLabel(t.type).toLowerCase()} ${t.job?.jobCode || ''}`.trim()}
            title="View details"
            onClick={(e) => { e.stopPropagation(); openDetail(t) }}
          >
            <ChevronRight strokeWidth={2} />
          </button>
        </div>
      ),
    },
  ]

  const totalPages = pagination?.totalPages ?? 1
  const s = summary || {}
  const summaryValue = (v) => (summary ? formatMoney(v ?? 0) : '—')

  return (
    <div className="admin-page">
      <AdminHeader
        title="Transactions"
        count={pagination?.total ?? rows.length}
        subtitle="Customer payments and refunds, newest first, with the platform revenue of each job."
        actions={<RefreshButton onRefresh={refresh} />}
      />

      <AdminToolbar
        query={query}
        onQuery={setQuery}
        placeholder="Search job code, client, worker or Stripe ID"
        filters={TABS}
        filter={tab}
        onFilter={changeTab}
        filterLabel="Filter by transaction type"
        renderFilter={(t) => `${t} (${tabCount(t, counts)})`}
      />

      <ListFilters fields={FILTER_FIELDS} onApply={(values) => { setFilters(toParams(values)); setPage(1) }} />

      <section className="admin-card px-5 py-4" aria-label="Revenue summary">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            ['Platform fee', s.platformFee],
            ['ASAP fee', s.priorityFee],
            ['Total revenue', s.total],
          ].map(([label, value]) => (
            <div key={label} className="admin-info-box">
              <p className="admin-info-label">{label}</p>
              <p className={`text-[18px] font-semibold tabular-nums ${label === 'Total revenue' ? 'text-primary' : 'text-dark-900'}`}>{summaryValue(value)}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted">
          {tab === 'Refunds'
            ? 'Refunds are not revenue, so the summary is zero on this tab.'
            : `Earned revenue from ${summary ? (s.count ?? 0).toLocaleString('en-US') : '—'} finished ${s.count === 1 ? 'job' : 'jobs'} matching your filters. Held payments count once the job is finished. Tax and the service fee are not revenue.`}
        </p>
      </section>

      {loading && <p role="status">Loading transactions…</p>}
      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[12px] bg-rose-50 px-4 py-3 text-[13.5px] text-rose-700">
          <span>Couldn&apos;t load transactions: {error}</span>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => refresh()}>Retry</button>
        </div>
      ) : (
        <AdminTable dense stackBelow={720} onRowClick={openDetail} columns={columns} rows={rows} empty={loading ? 'Loading…' : 'No transactions match your filters.'} />
      )}

      {!error && <Pager page={page} totalPages={totalPages} onPage={setPage} />}

      {selected && (
        <AdminModal
          title={`${typeLabel(selected.type)} · ${selected.job?.jobCode || 'Job'}`}
          subtitle={`Created ${formatDateTime(detail?.createdAt ?? selected.createdAt)}`}
          onClose={closeDetail}
          size="max-w-2xl"
          footer={<button type="button" className="btn btn-primary" onClick={closeDetail}>Close</button>}
        >
          {detailError && (
            <p className="text-[13px] text-rose-600">
              Couldn&apos;t load this transaction: {detailError}{' '}
              <button type="button" className="btn btn-sm btn-outline" onClick={() => openDetail(selected)}>Retry</button>
            </p>
          )}
          {!detail && !detailError && <p className="text-[13px] text-muted">Loading…</p>}
          {detail && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={detail.displayStatus} overrides={DISPLAY_STATUS} />
                {detail.escrowStatus && <StatusPill status={detail.escrowStatus} overrides={ESCROW_STATUS} />}
                {detail.paymentIntentStatus && <span className="text-[13px] text-muted">Stripe payment: {detail.paymentIntentStatus}</span>}
              </div>

              {(detail.failureCode || detail.failureMessage) && (
                <div className="admin-info-box border-rose-200 bg-rose-50/50">
                  <p className="admin-info-label">Failure{detail.failureCode ? ` (${detail.failureCode})` : ''}</p>
                  <p className="text-dark-900">{detail.failureMessage || '—'}</p>
                </div>
              )}

              <div className="admin-info-box">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="admin-info-label">Platform revenue</p>
                  <StatusPill status={detail.revenue?.state || 'none'} overrides={REVENUE_STATE} />
                </div>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  {[
                    ['Platform fee', 'platformFee'],
                    ['ASAP fee', 'priorityFee'],
                    ['Total revenue', 'total'],
                  ].map(([label, field]) => (
                    <div key={field}>
                      <p className="admin-info-label">{label}</p>
                      <p className="font-semibold text-dark-900 tabular-nums">{formatMoney(detail.revenue?.[field] ?? 0)}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[12px] text-muted">{revenueExplanation(detail)}</p>
                {detail.revenueAt && (
                  <p className="mt-1 text-[12px] text-muted">
                    Counted as revenue on {formatDateTime(detail.revenueAt)}. The dashboard&apos;s monthly revenue uses this date; this list filters by the date the record was created.
                  </p>
                )}
              </div>

              <div>
                <p className="admin-info-label mb-2">
                  {detail.type === 'refund' ? 'Returned to the customer' : 'Charged to the customer'}
                </p>
                <MoneyGrid
                  items={[
                    ['Service fee', detail.serviceFee],
                    ['Platform fee', detail.platformFee],
                    ['ASAP fee', detail.priorityFee],
                    ['Tax', detail.tax],
                    ['Total', detail.total],
                    ...(detail.type === 'payment' ? [['Refunded', detail.refundedAmount]] : []),
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="admin-info-box">
                  <p className="admin-info-label">Job</p>
                  <p className="font-semibold text-dark-900">{detail.job?.jobCode || 'Job unavailable'}</p>
                  {detail.job?.status && <StatusPill status={detail.job.status} />}
                </div>
                <div className="admin-info-box">
                  <p className="admin-info-label">{detail.type === 'refund' ? 'Original payment' : 'Refund'}</p>
                  {detail.relatedTransaction ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums text-dark-900">{formatMoney(detail.relatedTransaction.total)}</span>
                      <StatusPill status={detail.relatedTransaction.displayStatus} overrides={DISPLAY_STATUS} />
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => openDetail({ ...detail.relatedTransaction, job: detail.job })}
                      >
                        <Eye strokeWidth={2} /> View {typeLabel(detail.relatedTransaction.type).toLowerCase()}
                      </button>
                    </div>
                  ) : (
                    <p className="text-muted">{detail.type === 'refund' ? 'Not found' : 'No refund'}</p>
                  )}
                </div>
                <PersonBox label="Client" person={detail.client} />
                <PersonBox label="Worker" person={detail.worker} />
              </div>

              <div className="admin-info-box">
                <p className="admin-info-label">Stripe references</p>
                <p className="break-all font-mono text-[12px] text-dark-900">
                  Payment: {detail.stripePaymentIntentId || '—'}
                  <br />
                  Refund: {detail.stripeRefundId || '—'}
                  <br />
                  Transfer: {detail.stripeTransferId || '—'}
                </p>
              </div>

              <p className="text-[12px] text-muted">
                Created {formatDateTime(detail.createdAt)} · Last updated {formatDateTime(detail.updatedAt)}
              </p>
            </>
          )}
        </AdminModal>
      )}
    </div>
  )
}

export default Transactions
