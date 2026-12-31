import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, MapPin, CheckCircle2, AlertCircle, Layers } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import { todayDateString, formatSlotRange } from '../utils/date';

export default function ResourceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const [resource, setResource] = useState(null);
  const [date, setDate] = useState(todayDateString());
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [purpose, setPurpose] = useState('');
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    const loadResource = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await api.get(`/api/resources/${id}`);
        if (active) setResource(data);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadResource();
    return () => {
      active = false;
    };
  }, [id]);

  const loadAvailability = useCallback(async () => {
    setSlotsLoading(true);
    setError('');
    try {
      const data = await api.get(`/api/resources/${id}/availability?date=${date}`);
      setSlots(data.slots || []);
      setSelectedSlot((prev) => {
        const stillAvailable = data.slots?.find((s) => s.timeSlot === prev && s.available);
        return stillAvailable ? prev : null;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSlotsLoading(false);
    }
  }, [id, date]);

  useEffect(() => {
    if (resource) {
      loadAvailability();
    }
  }, [resource, loadAvailability]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedSlot) return;

    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api.post('/api/bookings', {
        resourceId: id,
        bookingDate: date,
        timeSlot: selectedSlot,
        purpose: purpose.trim(),
      });
      setSuccess(`Booking request submitted for ${date} at ${formatSlotRange(selectedSlot)}.`);
      setPurpose('');
      setSelectedSlot(null);
      await loadAvailability();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="card p-8 text-center">
        <p className="text-slate-600">{error || 'Resource not found.'}</p>
        <Link to="/" className="btn-secondary mt-4">
          Back to Resources
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" />
        Back to resources
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Resource Info */}
        <div className="card overflow-hidden lg:col-span-1">
          <div className="flex h-48 items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100">
            {resource.imageUrl ? (
              <img src={resource.imageUrl} alt={resource.name} className="h-full w-full object-cover" />
            ) : (
              <Layers className="h-12 w-12 text-brand-300" />
            )}
          </div>
          <div className="space-y-3 p-6">
            <span className="inline-block rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
              {resource.category}
            </span>
            <h1 className="text-xl font-bold text-slate-900">{resource.name}</h1>
            <p className="flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="h-4 w-4" />
              {resource.location}
            </p>
            <p className="text-sm leading-relaxed text-slate-600">
              {resource.description || 'Reserve this campus resource for one-hour sessions between 09:00 and 17:00.'}
            </p>
          </div>
        </div>

        {/* Availability & Booking Panel */}
        <div className="card p-6 lg:col-span-2">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Select Date &amp; Time Slot</h2>
              <p className="text-sm text-slate-500">One-hour slots from 09:00 to 17:00</p>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              <input
                type="date"
                value={date}
                min={todayDateString()}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSuccess('');
                }}
                className="input w-auto"
              />
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700 ring-1 ring-inset ring-rose-600/20">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {success}
              </span>
              <Link to="/my-bookings" className="whitespace-nowrap font-medium underline">
                View my bookings
              </Link>
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {slotsLoading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100" />
                ))
              : slots.map((slot) => {
                  const isSelected = selectedSlot === slot.timeSlot;
                  return (
                    <button
                      key={slot.timeSlot}
                      type="button"
                      disabled={!slot.available || isAdmin}
                      onClick={() => {
                        setSelectedSlot(isSelected ? null : slot.timeSlot);
                        setSuccess('');
                        setError('');
                      }}
                      className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-600/20'
                          : slot.available && !isAdmin
                          ? 'border-slate-200 bg-white hover:border-brand-300 hover:bg-slate-50'
                          : 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-75'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {slot.timeSlot}
                      </span>
                      <StatusBadge status={slot.isMine ? 'MY ' + slot.status : slot.status} />
                    </button>
                  );
                })}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4 border-t border-slate-100 pt-5">
            {isAdmin ? (
              <p className="text-sm text-slate-500">
                Admin accounts manage booking requests and cannot create student bookings.
              </p>
            ) : !user ? (
              <div className="flex items-center justify-between rounded-lg bg-slate-50 p-4">
                <p className="text-sm text-slate-600">Sign in as a student to request a time slot.</p>
                <Link to="/login" className="btn-primary">
                  Sign in
                </Link>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="purpose" className="mb-1 block text-sm font-medium text-slate-700">
                    Purpose of booking{' '}
                    {selectedSlot && (
                      <span className="font-normal text-brand-600">
                        ({date}, {formatSlotRange(selectedSlot)})
                      </span>
                    )}
                  </label>
                  <textarea
                    id="purpose"
                    rows={3}
                    required
                    maxLength={500}
                    placeholder="Briefly describe your lab work, course, or project..."
                    className="input resize-none"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!selectedSlot || !purpose.trim() || submitting}
                    className="btn-primary"
                  >
                    {submitting ? 'Submitting...' : 'Request Booking'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
