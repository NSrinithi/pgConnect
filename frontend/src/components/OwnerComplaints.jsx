
import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export default function OwnerComplaints({ token }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  async function call(url, method = "GET") {
    setError("");

    try {
      const res = await fetch(`${API_URL}${url}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status === 401) {
        throw new Error("Session expired. Please log in again.");
      }

      if (!res.ok) {
        throw new Error("Request failed");
      }

      setList(await res.json());
    } catch (err) {
      setError(
        err.message || "Could not load complaints. Check the server."
      );
    }
  }

  useEffect(() => {
    call("/api/complaints");
  }, []);

  if (error) return <p role="alert">{error}</p>;
  if (!list) return <p>Loading complaints…</p>;

  return (
    <>
      <h2>
        {list.filter((c) => c.status === "Open").length} open complaints
      </h2>

      <ul className="rooms">
        {list.map((c) => (
          <li key={c.id}>
            <b>Room {c.roomnumber}: {c.name}</b>

            <span>{c.description}</span>

            <small>
              {new Date(c.date).toLocaleDateString("en-IN")}, {c.status}
            </small>

            {c.status === "Open" && (
              <button
                onClick={() =>
                  call(`/api/complaints/${c.id}/resolve`, "POST")
                }
              >
                Mark resolved
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
