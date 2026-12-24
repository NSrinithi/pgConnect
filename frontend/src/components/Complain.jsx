
import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export default function Complaint({ token }) {
  const [form, setForm] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function send(e) {
    e.preventDefault();
    setSending(true);
    setMessage("");

    try {
      const res = await fetch(`${API_URL}/api/complaints`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ description: form }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to send complaint");
      }

      setForm("");
      setMessage("Complaint sent successfully.");
    } catch (error) {
      setMessage(error.message || "Couldn't send the complaint. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={send}
      style={{ display: "grid", gap: 12, maxWidth: 420, marginTop: 32 }}
    >
      <h2 style={{ margin: 0 }}>Raise a complaint</h2>

      <label>
        Problem
        <br />
        <textarea
          rows="4"
          className="mt-1 w-full rounded-lg border-2 border-[#1b2140] bg-white p-3"
          placeholder="For example: the fan is not working"
          value={form}
          onChange={(e) => setForm(e.target.value)}
          required
        />
      </label>

      <button
        disabled={sending}
        className="justify-self-start bg-[#1b2140] text-white disabled:opacity-60"
      >
        {sending ? "Sending..." : "Send complaint"}
      </button>

      {message && <p role="status">{message}</p>}
    </form>
  );
}
