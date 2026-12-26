import { useCallback, useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export default function OwnerComplaints({ token }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const loadComplaints = useCallback(async () => {
    setError("");

    try {
      const res = await fetch(`${API_URL}/api/complaints`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Could not load complaints.");
      }

      setList(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not connect to the server.");
    }
  }, [token]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  async function resolveComplaint(id) {
    setUpdatingId(id);
    setError("");

    try {
      const res = await fetch(
        `${API_URL}/api/complaints/${id}/resolve`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Could not update complaint.");
      }

      setList(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Could not update complaint.");
    } finally {
      setUpdatingId(null);
    }
  }

  if (!list && !error) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading complaints...
      </div>
    );
  }

  const openCount = (list || []).filter(
    (item) => item.status === "Open"
  ).length;

  const resolvedCount = (list || []).filter(
    (item) => item.status === "Resolved"
  ).length;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-amber-600">
            Property management
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Complaints
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Review and manage tenant support requests.
          </p>
        </div>

        <button
          onClick={loadComplaints}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-medium text-amber-800">Open complaints</p>
          <p className="mt-3 text-3xl font-bold text-amber-950">{openCount}</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="text-sm font-medium text-emerald-800">Resolved complaints</p>
          <p className="mt-3 text-3xl font-bold text-emerald-950">{resolvedCount}</p>
        </div>
      </div>

      {!error && list?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h3 className="text-lg font-semibold text-slate-800">
            No complaints yet
          </h3>
          <p className="mt-2 text-sm text-slate-500">
            Tenant requests will appear here when submitted.
          </p>
        </div>
      )}

      <div className="grid gap-4">
        {(list || []).map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Room {item.roomnumber || "—"}
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {item.name || "Tenant"}
                </h3>
              </div>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  item.status === "Resolved"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {item.status}
              </span>
            </div>

            <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-600">
              {item.description}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="text-xs text-slate-400">
                {item.date
                  ? new Date(item.date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : "Date unavailable"}
              </span>

              {item.status === "Open" && (
                <button
                  onClick={() => resolveComplaint(item.id)}
                  disabled={updatingId === item.id}
                  className="rounded-lg bg-[#1b2140] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#29345f] disabled:opacity-50"
                >
                  {updatingId === item.id ? "Updating..." : "Mark as resolved"}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}