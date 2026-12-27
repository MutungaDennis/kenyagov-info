import { OPEN_DATASETS } from "@/lib/open-data/catalogue";
import { getOpenDataDownloadAnalytics } from "@/lib/open-data/download-analytics";

export const dynamic = "force-dynamic";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  }).format(new Date(value));
}

function formatFilters(filters: Record<string, string | boolean>) {
  const labels: Record<string, string> = {
    county: "County",
    constituency: "Constituency",
    ward: "Ward",
  };
  const applied = Object.entries(filters ?? {}).map(([key, value]) => {
    if (key === "search" && value) return "Search applied";
    return labels[key] ? `${labels[key]}: ${value}` : null;
  }).filter(Boolean);

  return applied.length ? applied.join(" · ") : "All published records";
}

export default async function OpenDataDownloadsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ dataset?: string }>;
}) {
  const { dataset: requestedDataset } = await searchParams;
  const selectedDataset = OPEN_DATASETS.find((dataset) => dataset.slug === requestedDataset) ?? null;
  const analytics = await getOpenDataDownloadAnalytics(selectedDataset?.slug);

  return (
    <main>
      <h1 className="govuk-heading-xl">Open-data downloads</h1>
      <p className="govuk-body-l">
        Monitor successful dataset export requests, the format and filters used, and when each export was generated.
      </p>

      <form method="get" className="govuk-!-margin-bottom-6">
        <div className="govuk-form-group">
          <label className="govuk-label govuk-label--s" htmlFor="download-dataset-filter">
            Filter download totals and recent activity by dataset
          </label>
          <select
            id="download-dataset-filter"
            name="dataset"
            className="govuk-select"
            defaultValue={selectedDataset?.slug ?? ""}
          >
            <option value="">All datasets</option>
            {OPEN_DATASETS.map((dataset) => (
              <option key={dataset.slug} value={dataset.slug}>
                {dataset.title}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="govuk-button govuk-button--secondary govuk-!-margin-bottom-0">
          Apply filter
        </button>
      </form>

      {selectedDataset && (
        <p className="govuk-body">
          Showing download activity for <strong>{selectedDataset.title}</strong>. Choose “All datasets” to see
          every dataset.
        </p>
      )}

      <div className="admin-task-grid govuk-!-margin-bottom-6">
        <section className="admin-task-card" aria-label="All-time downloads">
          <h2 className="govuk-heading-s">All-time downloads</h2>
          <p className="govuk-heading-l govuk-!-margin-bottom-0">{analytics.totalDownloads.toLocaleString("en-KE")}</p>
        </section>
        <section className="admin-task-card" aria-label="Downloads in the last 7 days">
          <h2 className="govuk-heading-s">Last 7 days</h2>
          <p className="govuk-heading-l govuk-!-margin-bottom-0">{analytics.downloadsLastSevenDays.toLocaleString("en-KE")}</p>
        </section>
        <section className="admin-task-card" aria-label="Downloads in the last 30 days">
          <h2 className="govuk-heading-s">Last 30 days</h2>
          <p className="govuk-heading-l govuk-!-margin-bottom-0">{analytics.downloadsLastThirtyDays.toLocaleString("en-KE")}</p>
        </section>
      </div>

      <h2 className="govuk-heading-l">Downloads by dataset</h2>
      <div className="govuk-table-responsive govuk-!-margin-bottom-6">
        <table className="govuk-table">
          <caption className="govuk-visually-hidden">All-time successful downloads for each dataset</caption>
          <thead>
            <tr>
              <th scope="col" className="govuk-table__header">Dataset</th>
              <th scope="col" className="govuk-table__header">Successful downloads</th>
            </tr>
          </thead>
          <tbody>
            {analytics.downloadsByDataset.map((item) => (
              <tr key={item.dataset}>
                <td className="govuk-table__cell">{item.title}</td>
                <td className="govuk-table__cell">{item.downloadCount.toLocaleString("en-KE")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="govuk-heading-l">Recent downloads</h2>
      <p className="govuk-body-s">Times are shown in East Africa Time. Visitor IP addresses are not collected.</p>
      {analytics.recentDownloads.length === 0 ? (
        <p className="govuk-inset-text">
          {selectedDataset
            ? `No downloads have been recorded for ${selectedDataset.title} yet.`
            : "No dataset downloads have been recorded yet."}
        </p>
      ) : (
        <div className="govuk-table-responsive">
          <table className="govuk-table">
            <caption className="govuk-visually-hidden">Latest 100 open-data download events</caption>
            <thead>
              <tr>
                <th scope="col" className="govuk-table__header">Time (EAT)</th>
                <th scope="col" className="govuk-table__header">Dataset</th>
                <th scope="col" className="govuk-table__header">Format</th>
                <th scope="col" className="govuk-table__header">Rows</th>
                <th scope="col" className="govuk-table__header">Filters</th>
              </tr>
            </thead>
            <tbody>
              {analytics.recentDownloads.map((download) => (
                <tr key={download.id}>
                  <td className="govuk-table__cell">{formatDate(download.created_at)}</td>
                  <td className="govuk-table__cell">{download.dataset}</td>
                  <td className="govuk-table__cell">{download.format.toUpperCase()}</td>
                  <td className="govuk-table__cell">{download.row_count.toLocaleString("en-KE")}</td>
                  <td className="govuk-table__cell">{formatFilters(download.filters)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
