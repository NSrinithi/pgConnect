import { useState } from "react";

export default function Complaint({ token }) {
  const [form, setForm] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function send(e) {
    e.preventDefault();
    setSending(true);
    setMessage("");
    try {
      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ description: form }),
      });
      if (!res.ok) throw new Error();
      setForm("");
      setMessage("Complaint sent.");
    } catch {
      setMessage("Couldn’t send the complaint. Check the server terminal.");
    }
    setSending(false);
  }

  return (
    <form onSubmit={send} style={{ display: "grid", gap: 12, maxWidth: 420, marginTop: 32 }}>
      <h2 style={{ margin: 0 }}>Raise a complaint</h2>
      <label>Problem<br /><textarea rows="4" className="mt-1 w-full rounded-lg border-2 border-[#1b2140] bg-white p-3" placeholder="For example: the fan is not working" value={form} onChange={(e) => setForm(e.target.value)} required /></label>
      <button disabled={sending} className="justify-self-start bg-[#1b2140] text-white disabled:opacity-60">{sending ? "Sending…" : "Send complaint"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
