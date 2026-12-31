import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Power, AlertCircle, MapPin } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';

const EMPTY_FORM = {
  name: '',
  category: '',
  location: '',
  description: '',
  imageUrl: '',
};

export default function AdminResourcesPage() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/resources?includeInactive=true&limit=100');
      setResources(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (resource) => {
    setEditing(resource);
    setForm({
      name: resource.name || '',
      category: resource.category || '',
      location: resource.location || '',
      description: resource.description || '',
      imageUrl: resource.imageUrl || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        location: form.location.trim(),
        description: form.description.trim(),
        imageUrl: form.imageUrl.trim() || null,
      };
      if (editing) {
        await api.patch(`/api/resources/${editing._id}`, payload);
      } else {
        await api.post('/api/resources', payload);
      }
      setModalOpen(false);
      await loadResources();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (resource) => {
    setError('');
    try {
      await api.patch(`/api/resources/${resource._id}`, { isActive: !resource.isActive });
      await loadResources();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manage Resources</h1>
          <p className="mt-1 text-sm text-slate-600">
            Add new lab equipment, update details, or deactivate resources for maintenance.
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Resource
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-inset ring-rose-600/20">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card h-48 animate-pulse bg-slate-100" />
      ) : resources.length === 0 ? (
        <div className="card px-6 py-14 text-center text-sm text-slate-500">
          No resources created yet. Click &ldquo;Add Resource&rdquo; to get started.
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Location</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {resources.map((resource) => (
                <tr key={resource._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-medium text-slate-900">{resource.name}</td>
                  <td className="px-5 py-3.5 text-slate-600">{resource.category}</td>
                  <td className="px-5 py-3.5 text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {resource.location}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={resource.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => openEdit(resource)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => toggleActive(resource)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {resource.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-lg p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              {editing ? 'Edit Resource' : 'Add Resource'}
            </h2>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Name</label>
                <input
                  required
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Prusa MK4 3D Printer"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
                  <input
                    required
                    className="input"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="e.g. Fabrication"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Location</label>
                  <input
                    required
                    className="input"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g. Engineering Lab 204"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Image URL (optional)
                </label>
                <input
                  type="url"
                  className="input"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
                <textarea
                  rows={3}
                  className="input resize-none"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Key specs, safety notes, or usage instructions..."
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Saving...' : editing ? 'Save changes' : 'Create resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
