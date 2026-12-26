import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL;

export default function Complaint({ token }) {
  const [form, setForm] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(false);

  async function send(e) {
    e.preventDefault();

    if (!form.trim()) {
      setMessage("Please describe your problem.");
      return;
    }

    setSending(true);
    setMessage("");
    setSuccess(false);

    try {
      const res = await fetch(`${API_URL}/api/complaints`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ description: form.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Unable to send complaint.");
      }

      setForm("");
      setMessage("Your complaint has been submitted successfully.");
      setSuccess(true);
    } catch (error) {
      setMessage(error.message || "Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-widest text-amber-600">
          Tenant support
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          Raise a complaint
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Let your PG owner know if something needs attention.
        </p>
      </div>

      <form
        onSubmit={send}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="mb-6">
          <label
            htmlFor="complaint-description"
            className="mb-2 block text-sm font-semibold text-slate-800"
          >
            Describe your issue
          </label>

          <textarea
            id="complaint-description"
            rows={6}
            maxLength={1000}
            placeholder="For example: The fan in my room is not working..."
            className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100"
            value={form}
            onChange={(e) => setForm(e.target.value)}
            required
          />

          <p className="mt-2 text-right text-xs text-slate-400">
            {form.length}/1000 characters
          </p>
        </div>

        {message && (
          <div
            role={success ? "status" : "alert"}
            className={`mb-5 rounded-xl p-4 text-sm ${
              success
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={sending || !form.trim()}
          className="w-full rounded-xl bg-[#1b2140] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#29345f] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {sending ? "Submitting..." : "Submit complaint"}
        </button>
      </form>
    </div>
  );
}