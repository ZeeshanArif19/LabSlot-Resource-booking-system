import { useEffect, useState, useCallback } from 'react';
import { Check, X, Calendar, Clock, User as UserIcon, AlertCircle } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import Pagination from '../components/Pagination';
import { formatSlotRange } from '../utils/date';

const STATUS_TABS = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', ''];
const PAGE_LIMIT = 20;

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [decisionModal, setDecisionModal] = useState(null); // { booking, action: 'approve' | 'reject' }
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(PAGE_LIMIT));
      if (statusFilter) params.set('status', statusFilter);
      if (dateFilter) params.set('date', dateFilter);
      const data = await api.get(`/api/bookings?${params.toString()}`);
      const nextTotalPages = Math.max(1, data.totalPages || 1);
      if (page > nextTotalPages && data.total > 0) {
        setPage(nextTotalPages);
        return;
      }
      setBookings(data.items || []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      setTotalPages(nextTotalPages);
    } catch (err) {
      setError(err.message);
      setBookings([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFilter, page]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleStatusChange = (status) => {
    setStatusFilter(status);
    setPage(1);
  };

  const handleDateChange = (nextDate) => {
    setDateFilter(nextDate);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openModal = (booking, action) => {
    setRemarks(booking.adminRemarks || '');
    setDecisionModal({ booking, action });
  };

  const submitDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    setSubmitting(true);
    setError('');
    try {
      const { booking, action } = decisionModal;
      await api.patch(`/api/bookings/${booking._id}/${action}`, {
        adminRemarks: remarks.trim(),
      });
      setDecisionModal(null);
      setRemarks('');
      await loadBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Bookings Queue</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review student reservation requests, approve or reject slots, and leave remarks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => handleDateChange(e.target.value)}
            className="input w-auto"
          />
          {dateFilter && (
            <button onClick={() => handleDateChange('')} className="btn-secondary px-3">
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((status) => (
          <button
            key={status || 'ALL'}
            onClick={() => handleStatusChange(status)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              statusFilter === status
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {status || 'ALL'}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-600/20">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card h-28 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : error ? null : bookings.length === 0 ? (
        <div className="card px-6 py-14 text-center text-sm text-slate-500">
          No bookings match the selected filters.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <div
              key={booking._id}
              className="card flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base font-semibold text-slate-900">
                    {booking.resourceId?.name || 'Resource'}
                  </h2>
                  <StatusBadge status={booking.status} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <UserIcon className="h-3.5 w-3.5" />
                    {booking.studentId?.name} ({booking.studentId?.email})
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {booking.bookingDate}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {formatSlotRange(booking.timeSlot)}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{booking.purpose}</p>
                {booking.adminRemarks && (
                  <p className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                    <span className="font-medium text-slate-700">Remarks:</span> {booking.adminRemarks}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {booking.status === 'PENDING' && (
                  <button
                    onClick={() => openModal(booking, 'approve')}
                    className="btn-primary bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Check className="h-4 w-4" />
                    Approve
                  </button>
                )}
                {(booking.status === 'PENDING' || booking.status === 'APPROVED') && (
                  <button
                    onClick={() => openModal(booking, 'reject')}
                    className="btn-danger"
                  >
                    <X className="h-4 w-4" />
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!error && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={PAGE_LIMIT}
          loading={loading}
          onPageChange={handlePageChange}
          itemLabel={total === 1 ? 'booking' : 'bookings'}
        />
      )}

      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-md p-6">
            <h2 className="text-lg font-semibold text-slate-900 capitalize">
              {decisionModal.action} booking
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {decisionModal.booking.resourceId?.name} — {decisionModal.booking.bookingDate}{' '}
              {formatSlotRange(decisionModal.booking.timeSlot)}
            </p>
            <form onSubmit={submitDecision} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Admin remarks (optional)
                </label>
                <textarea
                  rows={3}
                  className="input resize-none"
                  placeholder={
                    decisionModal.action === 'approve'
                      ? 'e.g. Approved. Collect key at Room 101.'
                      : 'e.g. Equipment scheduled for calibration.'
                  }
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={
                    decisionModal.action === 'approve'
                      ? 'btn-primary bg-emerald-600 hover:bg-emerald-700'
                      : 'btn-danger'
                  }
                >
                  {submitting ? 'Saving...' : `Confirm ${decisionModal.action}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
