"use client";

import { useState, type FormEvent } from "react";

interface FieldErrors {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const validateClient = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (name.trim().length < 2) {
      errs.name = "Please enter your name (at least 2 characters).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Please enter a valid email address.";
    }
    if (subject.trim().length < 2) {
      errs.subject = "Please enter a short subject.";
    }
    if (message.trim().length < 10) {
      errs.message = "Please enter at least 10 characters in your message.";
    }
    return errs;
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setSuccessMsg("");

    const clientErrs = validateClient();
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      setFormError("Please fix the highlighted form errors and try again.");
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });

      const data = (await res.json()) as {
        message?: string;
        error?: string;
        fieldErrors?: FieldErrors;
      };

      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setFormError(data.error ?? "Unable to send your message.");
        return;
      }

      setSuccessMsg(
        data.message ?? "Message captured in the local demo inbox.",
      );
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch {
      setFormError("Network error while sending message.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-lg border border-alert/40 bg-alert/10 px-4 py-3 text-sm font-medium text-alert"
        >
          {formError}
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="rounded-lg border border-available/40 bg-available/10 px-4 py-3 text-sm font-medium text-available"
        >
          {successMsg}
        </div>
      ) : null}

      <div>
        <label htmlFor="contact-name" className="block text-sm font-medium text-ink">
          Full name *
        </label>
        <input
          id="contact-name"
          name="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? "contact-name-error" : undefined}
          className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
        />
        {fieldErrors.name ? (
          <p id="contact-name-error" className="mt-1 text-xs font-medium text-alert">
            {fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="contact-email" className="block text-sm font-medium text-ink">
          Email address *
        </label>
        <input
          id="contact-email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "contact-email-error" : undefined}
          className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
        />
        {fieldErrors.email ? (
          <p id="contact-email-error" className="mt-1 text-xs font-medium text-alert">
            {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="contact-subject" className="block text-sm font-medium text-ink">
          Subject *
        </label>
        <input
          id="contact-subject"
          name="subject"
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          aria-invalid={Boolean(fieldErrors.subject)}
          aria-describedby={
            fieldErrors.subject ? "contact-subject-error" : undefined
          }
          className="mt-1.5 h-11 w-full rounded-md border border-hairline bg-white px-3.5 text-sm text-ink"
        />
        {fieldErrors.subject ? (
          <p
            id="contact-subject-error"
            className="mt-1 text-xs font-medium text-alert"
          >
            {fieldErrors.subject}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-sm font-medium text-ink">
          Message *
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(fieldErrors.message)}
          aria-describedby={
            fieldErrors.message ? "contact-message-error" : undefined
          }
          className="mt-1.5 w-full rounded-md border border-hairline bg-white p-3.5 text-sm text-ink"
        />
        {fieldErrors.message ? (
          <p
            id="contact-message-error"
            className="mt-1 text-xs font-medium text-alert"
          >
            {fieldErrors.message}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-11 items-center justify-center rounded-md bg-plum px-6 text-sm font-semibold text-ivory hover:bg-plum-hover disabled:opacity-60"
      >
        {submitting ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
