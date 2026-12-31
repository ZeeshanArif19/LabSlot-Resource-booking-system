import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Layers, ArrowRight, AlertCircle } from 'lucide-react';
import { api } from '../api/client';
import Pagination from '../components/Pagination';

const PAGE_LIMIT = 12;

export default function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        params.set('page', String(page));
        params.set('limit', String(PAGE_LIMIT));
        if (search.trim()) params.set('search', search.trim());
        if (selectedCategory) params.set('category', selectedCategory);
        const data = await api.get(`/api/resources?${params.toString()}`);
        if (!controller.signal.aborted) {
          setResources(data.items || []);
          setCategories(data.categories || []);
          setTotal(typeof data.total === 'number' ? data.total : 0);
          setTotalPages(Math.max(1, data.totalPages || 1));
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
          setResources([]);
          setTotal(0);
          setTotalPages(1);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 150);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, selectedCategory, page]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Campus Lab Resources</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse available equipment and labs, inspect live hourly slots, and submit booking requests.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search labs, equipment..."
            className="input pl-9"
          />
        </div>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleCategoryChange('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              !selectedCategory
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat === selectedCategory ? '' : cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-inset ring-rose-600/20">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card h-64 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : error ? null : resources.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-16 text-center">
          <Layers className="h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">No resources found</h2>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search query or category filter.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((resource) => (
            <Link
              key={resource._id}
              to={`/resources/${resource._id}`}
              className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div className="relative flex h-40 items-center justify-center bg-gradient-to-br from-brand-50 to-slate-100">
                {resource.imageUrl ? (
                  <img
                    src={resource.imageUrl}
                    alt={resource.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Layers className="h-10 w-10 text-brand-300" />
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-medium text-brand-700 shadow-sm backdrop-blur">
                  {resource.category}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-semibold text-slate-900 group-hover:text-brand-700">
                  {resource.name}
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5" />
                  {resource.location}
                </p>
                <p className="mt-2.5 line-clamp-2 flex-1 text-sm text-slate-600">
                  {resource.description || 'Available for hourly student bookings.'}
                </p>
                <div className="mt-4 flex items-center gap-1 text-sm font-medium text-brand-600">
                  View availability
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </div>
              </div>
            </Link>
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
          itemLabel={total === 1 ? 'resource' : 'resources'}
        />
      )}
    </div>
  );
}
