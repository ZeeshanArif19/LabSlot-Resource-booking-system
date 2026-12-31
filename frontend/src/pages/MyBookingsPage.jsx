import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, AlertCircle, ClipboardList } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import { formatSlotRange } from '../utils/date';

const STATUS_TABS = ['', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = statusFilter ? `?status=${statusFilter}` : '';
      const data = await api.get(`/api/bookings/me${q}`);
      setBookings(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId) => {
    setBusyId(bookingId);
    setError('');
    try {
      await api.patch(`/api/bookings/${bookingId}/cancel`, {});
      await loadBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your lab reservation requests, status updates, and admin remarks.
          </p>
        </div>
        <Link to="/" className="btn-primary">
          New booking
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((status) => (
          <button
            key={status || 'ALL'}
            onClick={() => setStatusFilter(status)}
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
      ) : bookings.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <ClipboardList className="h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No bookings yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse campus resources and book your first time slot.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const res = booking.resourceId;
            const canCancel = booking.status === 'PENDING' || booking.status === 'APPROVED';
            return (
              <div key={booking._id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-base font-semibold text-slate-900">
                      {res?.name || 'Resource'}
                    </h2>
                    <StatusBadge status={booking.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {booking.bookingDate}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatSlotRange(booking.timeSlot)}
                    </span>
                    {res?.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {res.location}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-700">{booking.purpose}</p>
                  {booking.adminRemarks && (
                    <p className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Admin remarks:</span>{' '}
                      {booking.adminRemarks}
                    </p>
                  )}
                </div>

                {canCancel && (
                  <button
                    type="button"
                    disabled={busyId === booking._id}
                    onClick={() => handleCancel(booking._id)}
                    className="btn-secondary shrink-0 text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                  >
                    {busyId === booking._id ? 'Cancelling...' : 'Cancel'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
