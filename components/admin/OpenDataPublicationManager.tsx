"use client";

import { useState } from "react";
type Item = {
  datasetSlug: string;
  title: string;
  shortDescription: string;
  exportAvailable: boolean;
  isPublished: boolean;
  recordCount: number | null;
};

type Props = {
  initialItems: Item[];
};

export default function OpenDataPublicationManager({ initialItems }: Props) {
  const [items, setItems] = useState(initialItems);
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const changeStatus = async (item: Item) => {
    const nextStatus = !item.isPublished;
    if (item.isPublished && !window.confirm(`Unpublish ${item.title}? It will no longer appear on public open-data pages or in downloads.`)) {
      return;
    }

    setSavingSlug(item.datasetSlug);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/admin/open-data-publication", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetSlug: item.datasetSlug, isPublished: nextStatus }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Could not update dataset status.");
      }

      setItems((current) => current.map((dataset) =>
        dataset.datasetSlug === item.datasetSlug
          ? { ...dataset, isPublished: nextStatus }
          : dataset,
      ));
      setMessage(`${item.title} is now ${nextStatus ? "published" : "unpublished"}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update dataset status.");
    } finally {
      setSavingSlug(null);
    }
  };

  return (
    <>
      <p className="govuk-body" role="status" aria-live="polite">{message}</p>
      {error && <p className="govuk-error-message" role="alert">{error}</p>}
      {items.length === 0 ? (
        <p className="govuk-body">No datasets are configured yet.</p>
      ) : (
        <div className="govuk-table-responsive">
          <table className="govuk-table">
            <caption className="govuk-visually-hidden">Open-data publication status</caption>
            <thead>
              <tr>
                <th scope="col" className="govuk-table__header">Dataset</th>
                <th scope="col" className="govuk-table__header">Records</th>
                <th scope="col" className="govuk-table__header">Download</th>
                <th scope="col" className="govuk-table__header">Status</th>
                <th scope="col" className="govuk-table__header"><span className="govuk-visually-hidden">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.datasetSlug}>
                  <th scope="row" className="govuk-table__header">
                    <span>{item.title}</span>
                    <span className="govuk-hint govuk-!-display-block govuk-body-s govuk-!-margin-bottom-0">{item.shortDescription}</span>
                  </th>
                  <td className="govuk-table__cell">{item.recordCount == null ? "Not tracked" : item.recordCount.toLocaleString("en-KE")}</td>
                  <td className="govuk-table__cell">{item.exportAvailable ? "Available" : "Not available"}</td>
                  <td className="govuk-table__cell">{item.isPublished ? "Published" : "Unpublished"}</td>
                  <td className="govuk-table__cell">
                    <button
                      type="button"
                      className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0"
                      aria-label={`${item.isPublished ? "Unpublish" : "Publish"} ${item.title}`}
                      disabled={savingSlug !== null}
                      onClick={() => void changeStatus(item)}
                    >
                      {savingSlug === item.datasetSlug ? "Saving…" : item.isPublished ? "Unpublish" : "Publish"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
