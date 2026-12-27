import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  ACTIVE_RECORD_COLUMN,
  buildCorrectionPatch,
  getCorrectionDataset,
  isValidRecordId,
  sanitizeSearchTerm,
} from "./corrections-config";

export const CORRECTION_PAGE_SIZE = 20;
export const CORRECTION_MAX_PAGE_SIZE = 50;

export type CorrectionListResult = {
  rows: Record<string, unknown>[];
  total: number;
};

type UpdateResult =
  | { ok: true; record: Record<string, unknown> }
  | { ok: false; status: number; error: string; fields?: Record<string, string> };

function selectColumnsFor(dataset: { idColumn: string; fields: { name: string }[] }): string {
  return [dataset.idColumn, ...dataset.fields.map((field) => field.name)].join(",");
}

export async function listCorrectionRecords(
  supabase: SupabaseClient,
  datasetSlug: string,
  options: { q?: string; page?: number; pageSize?: number },
): Promise<CorrectionListResult> {
  const dataset = getCorrectionDataset(datasetSlug);
  if (!dataset) throw new Error("Unknown dataset.");

  const pageSize = Math.min(
    CORRECTION_MAX_PAGE_SIZE,
    Math.max(1, Math.floor(options.pageSize ?? CORRECTION_PAGE_SIZE)),
  );
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const from = (page - 1) * pageSize;
  const term = sanitizeSearchTerm(options.q ?? "");

  let query = supabase
    .from(dataset.table)
    .select(selectColumnsFor(dataset), { count: "exact" })
    .eq(ACTIVE_RECORD_COLUMN, true);

  if (term && dataset.searchColumns.length > 0) {
    query = query.or(
      dataset.searchColumns.map((column) => `${column}.ilike.%${term}%`).join(","),
    );
  }

  for (const order of dataset.orderColumns) {
    query = query.order(order.column, { ascending: order.ascending ?? true });
  }

  const { data, error, count } = await query.range(from, from + pageSize - 1);
  if (error) {
    console.error("[open-data corrections] List failed:", error);
    throw new Error("Could not load dataset records.");
  }

  return {
    rows: (data ?? []) as unknown as Record<string, unknown>[],
    total: count ?? 0,
  };
}

export async function updateCorrectionRecord(
  supabase: SupabaseClient,
  datasetSlug: string,
  id: string,
  input: unknown,
): Promise<UpdateResult> {
  const dataset = getCorrectionDataset(datasetSlug);
  if (!dataset) {
    return { ok: false, status: 404, error: "Dataset not found." };
  }
  if (!isValidRecordId(id)) {
    return { ok: false, status: 400, error: "Invalid record reference." };
  }

  const parsed = buildCorrectionPatch(dataset, input);
  if (!parsed.ok) {
    return {
      ok: false,
      status: 400,
      error: "Check the highlighted fields and try again.",
      fields: parsed.errors,
    };
  }

  const { data, error } = await supabase
    .from(dataset.table)
    .update(parsed.patch)
    .eq(dataset.idColumn, id)
    .select(selectColumnsFor(dataset))
    .maybeSingle();

  if (error) {
    console.error("[open-data corrections] Update failed:", error);

    if (error.code === "23505") {
      return {
        ok: false,
        status: 409,
        error: "Another record already uses that code. Use a unique code.",
      };
    }
    if (error.code === "23503") {
      return {
        ok: false,
        status: 409,
        error: "This change conflicts with a linked record. Check the codes and try again.",
      };
    }
    if (error.code === "PGRST204" || /column .* does not exist/i.test(error.message)) {
      return {
        ok: false,
        status: 500,
        error: "This correction could not be saved because the dataset schema no longer matches the edit form.",
      };
    }

    return {
      ok: false,
      status: 500,
      error: "Could not save the correction. Please try again.",
    };
  }

  if (!data) {
    return {
      ok: false,
      status: 404,
      error: "Record not found. It may have been removed since the list was loaded.",
    };
  }

  return { ok: true, record: data as unknown as Record<string, unknown> };
}
