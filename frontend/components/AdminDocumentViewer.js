"use client";

import { useEffect } from "react";

// Opens a patient's document for the MedFund team: photos as a picture, PDFs in the browser's
// own PDF viewer. Admin screens stay in English.
// TODO: with the backend, load the file from private storage with the admin's login, never a public link

// Chrome won't open a PDF from a data: link, so it becomes a short-lived blob: link
// (made when the admin opens it, removed when they close it)
export function toBlobUrl(dataUrl) {
  const [head, base64] = dataUrl.split(",");
  const type = head.slice(5, head.indexOf(";"));
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type }));
}

export default function AdminDocumentViewer({ doc, url, title, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="docview" role="dialog" aria-modal="true" aria-label={title}>
      <div className="docview-bar">
        <b>{title}</b>
        <small>{doc.name}</small>
        <a className="btn btn-ghost" href={url} download={doc.name}>⬇ Download</a>
        <button type="button" className="btn btn-blue" onClick={onClose}>✕ Close</button>
      </div>
      <div className="docview-body">
        {/* eslint-disable-next-line @next/next/no-img-element -- the applicant's own document */}
        {doc.type === "image" && <img src={url} alt={title} />}
        {doc.type === "pdf" && <iframe src={url} title={title} />}
      </div>
    </div>
  );
}