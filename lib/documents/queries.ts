import { unstable_cache } from "next/cache";

import { normalizeSearchQuery } from "@/lib/search/cache-key";
import { createPublicClient } from "@/lib/supabase/public";

export const DOCUMENT_PAGE_SIZE = 30;
export const DOCUMENTS_CACHE_TAG = "documents";
export const DOCUMENT_SEARCH_CACHE_TAG = "document-search";

export type DocumentSearchParams = {
  q?: string;
  category?: string;
  type?: string;
  topic?: string;
  institution?: string;
  status?: string;
  year_from?: string;
  year_to?: string;
  sort?: string;
  page?: string;
};

export type DocumentSearchRow = {
  id: string;
  title: string;
  short_title?: string | null;
  slug: string;
  summary: string | null;
  publisher_text: string | null;
  publication_date: string | null;
  document_year?: number | null;

  category_name?: string | null;
  category_slug?: string | null;

  type_name: string | null;
  type_slug?: string | null;

  status?: string | null;
  total_count?: number | string | null;

  [key: string]: unknown;
};

export type DocumentFinderRow = DocumentSearchRow & {
  href: string;
};

export type DocumentCategoryFilter = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
};

export type DocumentTypeFilter = {
  id: string;
  name: string;
  slug: string;
  category_id: string | null;
};

export type DocumentTopicFilter = {
  id: string;
  name: string;
  slug: string;
};

function parseOptionalYear(value?: string) {
  if (!value) return null;

  const parsed = Number(value);

  if (!Number.isInteger(parsed)) {
    return null;
  }

  return parsed;
}

function parsePage(value?: string) {
  const parsed = Number(value ?? 1);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return 1;
  }

  return parsed;
}

const getCachedDocumentSearch = unstable_cache(
  async (
    q: string | null,
    category: string | null,
    type: string | null,
    topic: string | null,
    institution: string | null,
    status: string | null,
    yearFrom: number | null,
    yearTo: number | null,
    sort: string,
    page: number,
  ) => {
    const supabase = createPublicClient();
    const offset = (page - 1) * DOCUMENT_PAGE_SIZE;

    const { data, error } = await supabase.rpc("search_documents", {
      p_query: q,
      p_category_slug: category,
      p_type_slug: type,
      p_topic_slug: topic,
      p_institution_id: institution,
      p_status: status,
      p_year_from: yearFrom,
      p_year_to: yearTo,
      p_sort: sort,
      p_limit: DOCUMENT_PAGE_SIZE,
      p_offset: offset,
    });

    if (error) {
      throw new Error(`Unable to load documents: ${error.message}`);
    }

    const rawRows = (data ?? []) as DocumentSearchRow[];
    const rows = rawRows.filter((row) => Boolean(row.slug));

    return {
      rows,
      page,
      pageSize: DOCUMENT_PAGE_SIZE,
      total: Number(rows[0]?.total_count ?? 0),
    };
  },
  ["public-documents-search-v1"],
  {
    revalidate: 3600,
    tags: [DOCUMENTS_CACHE_TAG, DOCUMENT_SEARCH_CACHE_TAG],
  },
);

export async function searchPublicDocuments(params: DocumentSearchParams) {
  const normalizedQ = normalizeSearchQuery(params.q);
  return getCachedDocumentSearch(
    normalizedQ || null,
    params.category?.trim() || null,
    params.type?.trim() || null,
    params.topic?.trim() || null,
    params.institution?.trim() || null,
    params.status?.trim() || null,
    parseOptionalYear(params.year_from),
    parseOptionalYear(params.year_to),
    params.sort?.trim() || "newest",
    parsePage(params.page),
  );
}

const getCachedDocumentFilters = unstable_cache(
  async () => {
    const supabase = createPublicClient();

    const [
      { data: categories, error: categoriesError },
      { data: types, error: typesError },
      { data: topics, error: topicsError },
    ] = await Promise.all([
      supabase
        .from("document_categories")
        .select("id,name,slug,description")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),

      supabase
        .from("document_types")
        .select("id,name,slug,category_id")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),

      supabase
        .from("document_topics")
        .select("id,name,slug")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

    if (categoriesError) {
      throw new Error(
        `Unable to load document categories: ${categoriesError.message}`,
      );
    }

    if (typesError) {
      throw new Error(
        `Unable to load document types: ${typesError.message}`,
      );
    }

    if (topicsError) {
      throw new Error(
        `Unable to load document topics: ${topicsError.message}`,
      );
    }

    return {
      categories: (categories ?? []) as DocumentCategoryFilter[],
      types: (types ?? []) as DocumentTypeFilter[],
      topics: (topics ?? []) as DocumentTopicFilter[],
    };
  },
  ["public-documents-filters-v1"],
  {
    revalidate: 86_400,
    tags: [DOCUMENTS_CACHE_TAG, DOCUMENT_SEARCH_CACHE_TAG],
  },
);

export function getDocumentFilters() {
  return getCachedDocumentFilters();
}

async function fetchPublicDocumentBySlug(slug: string) {
  const supabase = createPublicClient();

  const { data: document, error } = await supabase
    .from("documents")
    .select(`
      *,
      document_type:document_types(
        id,
        name,
        slug,
        category_id
      ),
      series:document_series(
        id,
        name,
        slug
      )
    `)
    .eq("slug", slug)
    .not("published_at", "is", null)
    .neq("status", "Draft")
    .maybeSingle();

  if (error) {
    throw new Error(`Unable to load document: ${error.message}`);
  }

  if (!document) {
    return null;
  }

  const [
    { data: sections, error: sectionsError },
    { data: files, error: filesError },
    { data: versions, error: versionsError },
    { data: topicLinks, error: topicsError },
  ] = await Promise.all([
    supabase
      .from("document_sections")
      .select("*")
      .eq("document_id", document.id)
      .order("sort_order", { ascending: true }),

    supabase
      .from("document_files")
      .select("*")
      .eq("document_id", document.id)
      .order("is_primary", { ascending: false }),

    supabase
      .from("document_versions")
      .select("*")
      .eq("document_id", document.id)
      .order("version_date", { ascending: false }),

    supabase
      .from("document_topic_links")
      .select("topic:document_topics(id,name,slug)")
      .eq("document_id", document.id),
  ]);

  if (sectionsError) {
    throw new Error(sectionsError.message);
  }

  if (filesError) {
    throw new Error(filesError.message);
  }

  if (versionsError) {
    throw new Error(versionsError.message);
  }

  if (topicsError) {
    throw new Error(topicsError.message);
  }

  return {
    document,
    sections: sections ?? [],
    files: files ?? [],
    versions: versions ?? [],
    topicLinks: topicLinks ?? [],
  };
}

export function getPublicDocument(slug: string) {
  const cleanSlug = slug.trim();
  const cached = unstable_cache(
    () => fetchPublicDocumentBySlug(cleanSlug),
    ["public-document-v1", cleanSlug],
    {
      revalidate: 3600,
      tags: [DOCUMENTS_CACHE_TAG, `document-${cleanSlug}`],
    },
  );
  return cached();
}
