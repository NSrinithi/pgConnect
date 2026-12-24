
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
    <main className="app-layout">

      {/* =================================
          MOBILE TOP HEADER
      ================================= */}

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

      {/* =================================
          SIDEBAR OVERLAY
      ================================= */}

      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* =================================
          SIDEBAR NAVIGATION
      ================================= */}

      <header
        id="pg-sidebar"
        className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}
      >

        <h1>PGConnect</h1>

        <nav aria-label="Main navigation">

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
              >
                {label}
              </button>

            ))}

          {/* LOGOUT */}

          <button
            type="button"
            className="logout-btn"
            onClick={() => {
              setSidebarOpen(false);
              logout();
            }}
          >
            Log out
          </button>

        </nav>

      </header>

      {/* =================================
          MAIN DASHBOARD CONTENT
      ================================= */}

      <section className="dashboard-content">

        {/* Welcome message */}

        <p className="text-2xl font-extrabold">
          Hi,{" "}
          {user.role === "owner"
            ? "Owner"
            : user.name || "there"}{" "}
          👋
        </p>

        {/* Loading and error states */}

        {page !== "complaints" && error && (
          <p role="alert">{error}</p>
        )}

        {page !== "complaints" && !error && !rows && (
          <p>Loading {page}…</p>
        )}

        {rows?.length === 0 && (
          <p>No {page} yet. Add entries in BuildFree.</p>
        )}

        {/* Dashboard pages */}

        {rows?.length > 0 && (
          <>
            {page === "rooms" && (
              <Rooms rows={rows} />
            )}

            {page === "tenants" && (
              <Tenants rows={rows} />
            )}

            {page === "announcements" && (
              <Announcements rows={rows} />
            )}

            {page === "rent" && (
              <Rent rows={rows} user={user} />
            )}
          </>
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

      <div className="scroll">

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
      .then((res) => (
        res.ok ? res.json() : []
      ))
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
    .reduce(
      (sum, r) => sum + Number(r.amount || 0),
      0
    );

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
        className="underline"
        href={`mailto:${email}?subject=${encodeURIComponent(
          "Rent reminder"
        )}&body=${encodeURIComponent(body)}`}
      >
        Send reminder
      </a>
    );
  };

  return (
    <>
      <h2>{rupees(due)} unpaid</h2>

      {late > 0 && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 p-3 text-red-800"
        >
          {owner
            ? `Overdue payments: ${late}`
            : "Your rent is overdue. Please pay your PG owner."}
        </p>
      )}

      <div className="scroll">

        <table>

          <thead>
            <tr>
              <th>Tenant</th>
              <th>Month</th>
              <th>Amount</th>
              <th>Due</th>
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
                  <span
                    className={`badge ${
                      overdue(r)
                        ? "late"
                        : unpaid(r)
                        ? "wait"
                        : "ok"
                    }`}
                  >
                    {overdue(r) ? "Overdue" : r.status}
                  </span>
                </td>

                {owner && (
                  <td>
                    {overdue(r) && reminder(r)}
                  </td>
                )}

              </tr>

            ))}

          </tbody>

        </table>

      </div>
    </>
  );
}
