import { NextResponse } from "next/server";
import { getDatasetMetadata } from "@/lib/open-data/catalogue";
import { DATA_COLLECTIONS } from "@/lib/open-data/collections";
import { buildEdgeCacheHeaders } from "@/lib/search/cache-key";
import { getPublishedOpenDatasets } from "@/lib/open-data/publication";

export const dynamic = "force-dynamic";

export async function GET() {
  const datasets = await getPublishedOpenDatasets();
  const publishedSlugs = new Set(datasets.map((dataset) => dataset.slug));
  const datasetRecords = datasets.map((dataset) => {
    const meta = getDatasetMetadata(dataset);
    return {
      id: dataset.slug,
      name: dataset.title,
      description: dataset.shortDescription,
      theme: dataset.theme,
      themeLabel: dataset.themeLabel,
      publisher: dataset.publisher,
      compiler: dataset.compiler,
      temporalCoverage: dataset.temporalCoverage,
      geographicCoverage: dataset.geographicCoverage,
      updateFrequency: dataset.updateFrequency,
      licence: dataset.licence,
      formats: dataset.formats,
      downloadStatus: dataset.exportEndpoint ? "available" : "summary-only",
      fields: dataset.fields,
      distributions: dataset.exportEndpoint ? dataset.formats.map((format) => ({
        format,
        mediaType: format === "csv" ? "text/csv" : format === "xml" ? "application/xml" : "application/json",
        downloadUrl: `${dataset.exportEndpoint}?format=${format}`,
      })) : [],
      endpoint: dataset.exportEndpoint || null,
      page: `/open-data/${dataset.slug}`,
      sourceSystem: dataset.sourceSystem,
      table: dataset.tableName || null,
      sources: dataset.sources,
      sourceUrls: dataset.sourceUrls || [],
      hasVisualSummary: dataset.hasVisualSummary,
      collections: meta.collections,
      qualityNotes: meta.qualityNotes,
    };
  });

  const collections = DATA_COLLECTIONS.map((collection) => ({
    id: collection.slug,
    name: collection.title,
    description: collection.shortDescription,
    featured: Boolean(collection.featured),
    page: `/open-data/collections/${collection.slug}`,
    datasets: collection.datasetSlugs.filter((slug) => publishedSlugs.has(slug)),
  })).filter((collection) => collection.datasets.length > 0);

  return NextResponse.json(
    {
      name: "CitizenGuide.KE Open Data",
      mission: "Find, understand and reuse public information about Kenyan government, elections, counties and services.",
      licence: "Reuse permitted with credit — see /open-data/standards. Not a substitute for official statistics.",
      publisher: "CitizenGuide.KE",
      notice: "Independent compilation of public information. Private feedback, analytics and account tables are not exposed.",
      pages: {
        home: "/open-data",
        catalogue: "/open-data/datasets",
        portals: "/open-data/portals",
        standards: "/open-data/standards",
        suggest: "/open-data/suggest",
      },
      collections,
      datasets: datasetRecords,
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        ...buildEdgeCacheHeaders(["open-data", "datasets"]),
      },
    },
  );
}
