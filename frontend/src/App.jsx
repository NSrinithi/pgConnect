
import { useEffect, useState } from "react";
import "./App.css";

import Login from "./components/Login.jsx";
import Complaint from "./components/Complain.jsx";
import OwnerComplaints from "./components/OwnerComplaints.jsx";

// Dashboard navigation
const pages = {
  rooms: "Rooms",
  tenants: "Tenants",
  announcements: "Announcements",
  rent: "Rent",
  complaints: "Complaints",
};

const API_URL = import.meta.env.VITE_API_URL;

// BuildFree may nest fields under data or fields
const fieldsOf = (r) => ({
  ...(r.data ?? r.fields ?? r),
  recordId: r.recordId,
});

// Formatting helpers
const rupees = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN")}`;

const day = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    : "";

// =====================================
// MAIN APP
// =====================================

export default function App() {
  
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("user"));
    } catch {
      return null;
    }
  });

  

  const save = (u) => {
    if (u) {
      sessionStorage.setItem("user", JSON.stringify(u));
    } else {
      sessionStorage.removeItem("user");
    }

    setUser(u);
  };

  return user ? (
    <Dashboard user={user} logout={() => save(null)} />
  ) : (
    <Login onLogin={save} />
  );
}

// =====================================
// DASHBOARD
// =====================================

function Dashboard({ user, logout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [page, setPage] = useState(
    user.role === "owner" ? "rooms" : "announcements"
  );

  const [state, setState] = useState({
    rows: null,
    error: "",
  });

  // Close sidebar using Escape key
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Prevent background scrolling while sidebar is open
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [sidebarOpen]);

  // Fetch dashboard data
  useEffect(() => {
    if (page === "complaints") return;

    let current = true;

    setState({
      rows: null,
      error: "",
    });

    fetch(`${API_URL}/api/${page}`, {
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => {
        if (res.status === 401) {
          logout();
          throw new Error("Unauthorized");
        }

        if (!res.ok) {
          throw new Error("Request failed");
        }

        return res.json();
      })
      .then((json) => {
        if (!Array.isArray(json)) {
          throw new Error("Invalid response");
        }

        if (current) {
          setState({
            page,
            rows: json.map(fieldsOf),
            error: "",
          });
        }
      })
      .catch((err) => {
        if (current && err.message !== "Unauthorized") {
          setState({
            page,
            rows: null,
            error: `Couldn't load ${page}. Check that the server is running.`,
          });
        }
      });

    return () => {
      current = false;
    };
  }, [page, user.token]);

  const { error } = state;

  const rows = state.page === page ? state.rows : null;

  // Navigation handler
  const navigate = (key) => {
    setPage(key);
    setSidebarOpen(false);
  };

  
  return (
    <main className="app-layout min-h-screen bg-[#F7F8FA]">

      {/* Mobile Header */}
      <div className="mobile-topbar">
        <h1>PGConnect</h1>
        <button
          className="mobile-menu-btn"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={sidebarOpen}
          aria-controls="pg-sidebar"
        >
          ☰
        </button>
      </div>

      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <header
        id="pg-sidebar"
        className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}
      >
        <div className="px-6 py-7 border-b border-white/10">
          <h1 className="text-2xl font-bold tracking-wide text-white">
            PG<span className="text-[#D6AD60]">Connect</span>
          </h1>
          <p className="mt-2 text-xs tracking-wider text-slate-400 uppercase">
            {user.role === "owner" ? "Owner Portal" : "Tenant Portal"}
          </p>
        </div>

        <nav className="px-4 py-6 flex flex-col gap-2" aria-label="Main navigation">

          <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
            Workspace
          </p>

          {Object.entries(pages)
            .filter(([key]) =>
              user.role === "owner" ||
              ["announcements", "rent", "complaints"].includes(key)
            )
            .map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={page === key}
                onClick={() => navigate(key)}
                className={`w-full rounded-xl px-4 py-3 text-left text-sm font-medium transition-all duration-200 ${
                  page === key
                    ? "bg-[#D6AD60] text-[#101B35] shadow-md"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}

          <button
            type="button"
            className="logout-btn mt-8 w-full rounded-xl px-4 py-3 text-left text-sm font-medium text-red-300 hover:bg-red-500/10"
            onClick={() => {
              setSidebarOpen(false);
              logout();
            }}
          >
            Log out
          </button>
        </nav>
      </header>

      {/* Dashboard Content */}
      <section className="dashboard-content min-h-screen px-5 py-8 md:px-10">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-sm font-medium text-slate-500">
              {user.role === "owner" ? "Owner Dashboard" : "Tenant Dashboard"}
            </p>

            <h2 className="text-2xl font-bold tracking-tight text-[#101B35] md:text-3xl">
              Welcome, {user.role === "owner"
                ? "Owner"
                : user.name || "there"} 👋
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Here's what's happening with your PG today.
            </p>
          </div>

          <div className="rounded-xl border border-[#E8D8B8] bg-white px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Account
            </p>
            <p className="mt-1 text-sm font-semibold capitalize text-[#101B35]">
              {user.role}
            </p>
          </div>
        </div>

        {/* Loading and Error States */}
        {page !== "complaints" && error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {page !== "complaints" && !error && !rows && (
          <p className="rounded-xl bg-white p-5 text-sm text-slate-500 shadow-sm">
            Loading {page}...
          </p>
        )}

        {rows?.length === 0 && (
          <p className="rounded-xl bg-white p-5 text-sm text-slate-500 shadow-sm">
            No {page} yet. Add entries in BuildFree.
          </p>
        )}

        {/* Dashboard Pages */}
        {rows?.length > 0 && (
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm md:p-7">
            {page === "rooms" && <Rooms rows={rows} />}
            {page === "tenants" && <Tenants rows={rows} />}
            {page === "announcements" && <Announcements rows={rows} />}
            {page === "rent" && <Rent rows={rows} user={user} />}
          </div>
        )}

        {/* Complaints */}
        {page === "complaints" && (
          user.role === "owner" ? (
            <OwnerComplaints token={user.token} />
          ) : (
            <Complaint token={user.token} />
          )
        )}

      </section>
    </main>
  );

}

// =====================================
// ROOMS
// =====================================

function Rooms({ rows }) {
  const free = rows.reduce(
    (sum, r) =>
      sum + Math.max(
        0,
        Number(r.capacity || 0) -
        Number(r.occupiedbeds || 0)
      ),
    0
  );

  return (
    <>
      <h2>
        {free} {free === 1 ? "bed" : "beds"} free
      </h2>

      <ul className="rooms">

        {rows.map((r, i) => (

          <li key={r.recordId || i}>

            <strong>{r.roomnumber}</strong>

            <span>
              {rupees(r.monthlyrent)} a month
            </span>

            <div className="beds" aria-hidden="true">

              {Array.from(
                { length: Number(r.capacity) || 0 },
                (_, b) => (
                  <i
                    key={b}
                    className={
                      b < Number(r.occupiedbeds || 0)
                        ? "taken"
                        : ""
                    }
                  />
                )
              )}

            </div>

            <span>
              {r.occupiedbeds} of {r.capacity} beds taken
            </span>

          </li>

        ))}

      </ul>
    </>
  );
}

// =====================================
// TENANTS
// =====================================


function Tenants({ rows }) {
  return (
    <>
      <h2>
        {rows.length}{" "}
        {rows.length === 1 ? "tenant" : "tenants"}
      </h2>

      {/* Desktop and tablet table */}
      <div className="scroll tenant-table">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Room</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Joined</th>
            </tr>
          </thead>

          <tbody>
            {rows.map((t, i) => (
              <tr key={t.recordId || i}>
                <td>{t.name}</td>
                <td>{t.roomnumber}</td>
                <td>{t.phone}</td>
                <td>{t.email}</td>
                <td>{day(t.joindate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile tenant cards */}
      <div className="tenant-mobile-list">
        {rows.map((t, i) => (
          <article className="tenant-mobile-card" key={t.recordId || i}>
            <div className="tenant-card-heading">
              <h3>{t.name}</h3>
              <span>{t.roomnumber}</span>
            </div>

            <div className="tenant-card-details">
              <p>
                <span>Phone</span>
                <strong>{t.phone}</strong>
              </p>

              <p>
                <span>Email</span>
                <strong>{t.email}</strong>
              </p>

              <p>
                <span>Joined</span>
                <strong>{day(t.joindate) || "—"}</strong>
              </p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}


// =====================================
// ANNOUNCEMENTS
// =====================================

function Announcements({ rows }) {
  return (
    <>
      <h2>Announcements</h2>

      <ul className="rooms">

        {rows.map((a, i) => (

          <li key={a.recordId || i}>

            <b>{a.title}</b>

            <span>{a.message}</span>

            <small>{day(a.date)}</small>

          </li>

        ))}

      </ul>
    </>
  );
}

// =====================================
// RENT MANAGEMENT
// =====================================


function Rent({ rows, user }) {
  const owner = user.role === "owner";

  const [emails, setEmails] = useState({});

  // Fetch tenant emails for owner reminders
  useEffect(() => {
    if (!owner) return;

    fetch(`${API_URL}/api/tenants`, {
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((list) => {
        if (!Array.isArray(list)) return;

        setEmails(
          Object.fromEntries(
            list.map(fieldsOf).map((t) => [
              String(t.name || "").trim().toLowerCase(),
              t.email,
            ])
          )
        );
      })
      .catch(() => {});
  }, [owner, user.token]);

  // Payment status
  const unpaid = (r) =>
    String(r.status || "").trim().toLowerCase() !== "paid";

  // Overdue calculation
  const overdue = (r) => {
    if (!unpaid(r) || !r.duedate) return false;

    const dueDate = new Date(r.duedate);
    dueDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return dueDate < today;
  };

  const due = rows
    .filter(unpaid)
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const late = rows.filter(overdue).length;

  // Email reminder
  const reminder = (r) => {
    const email =
      emails[String(r.tenant || "").trim().toLowerCase()];

    if (!email) return null;

    const body =
      `Hi ${r.tenant},\n\n` +
      `Your rent of ${rupees(r.amount)} for ${r.month} ` +
      `was due on ${day(r.duedate)}. Please pay it soon.\n\n` +
      `Thank you.`;

    return (
      <a
        className="rent-reminder"
        href={`mailto:${email}?subject=${encodeURIComponent(
          "Rent reminder"
        )}&body=${encodeURIComponent(body)}`}
      >
        Send reminder
      </a>
    );
  };

  const statusLabel = (r) =>
    overdue(r) ? "Overdue" : r.status || "Pending";

  const statusClass = (r) =>
    overdue(r) ? "late" : unpaid(r) ? "wait" : "ok";

  return (
    <>
      {/* Rent summary */}
      <div className="rent-summary">
        <div>
          <span>{owner ? "Total unpaid rent" : "Your unpaid rent"}</span>
          <h2>{rupees(due)}</h2>
        </div>

        <div className="rent-summary-icon">₹</div>
      </div>

      {late > 0 && (
        <p role="alert" className="rent-overdue-alert">
          {owner
            ? `Overdue payments: ${late}`
            : "Your rent is overdue. Please pay your PG owner."}
        </p>
      )}

      {/* Desktop and tablet table */}
      <div className="scroll rent-table">
        <table>
          <thead>
            <tr>
              <th>Tenant</th>
              <th>Month</th>
              <th>Amount</th>
              <th>Due date</th>
              <th>Status</th>
              {owner && <th>Action</th>}
            </tr>
          </thead>

          <tbody>
            {rows.map((r, i) => (
              <tr key={r.recordId || i}>
                <td>{r.tenant}</td>
                <td>{r.month}</td>
                <td>{rupees(r.amount)}</td>
                <td>{day(r.duedate)}</td>
                <td>
                  <span className={`badge ${statusClass(r)}`}>
                    {statusLabel(r)}
                  </span>
                </td>
                {owner && (
                  <td>{overdue(r) && reminder(r)}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile rent cards */}
      <div className="rent-mobile-list">
        {rows.map((r, i) => (
          <article className="rent-mobile-card" key={r.recordId || i}>
            <div className="rent-card-heading">
              <div>
                <span className="rent-label">
                  {owner ? "TENANT" : "RENT PAYMENT"}
                </span>
                <h3>{owner ? r.tenant : r.month}</h3>
              </div>

              <span className={`badge ${statusClass(r)}`}>
                {statusLabel(r)}
              </span>
            </div>

            <div className="rent-card-amount">
              <span>Rent amount</span>
              <strong>{rupees(r.amount)}</strong>
            </div>

            <div className="rent-card-details">
              {owner && (
                <p>
                  <span>Month</span>
                  <strong>{r.month || "—"}</strong>
                </p>
              )}

              <p>
                <span>Due date</span>
                <strong>{day(r.duedate) || "—"}</strong>
              </p>
            </div>

            {owner && overdue(r) && reminder(r) && (
              <div className="rent-card-action">
                {reminder(r)}
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}

