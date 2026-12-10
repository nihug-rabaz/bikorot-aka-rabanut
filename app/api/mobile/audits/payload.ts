import type { SaveAuditParams } from "@/lib/audits/persist"

const str = (v: unknown) => (typeof v === "string" ? v : "")
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0)

/** Validates the JSON body for create/update; returns null if it is malformed. */
export function parseSavePayload(body: unknown): SaveAuditParams | null {
  if (!body || typeof body !== "object") return null
  const b = body as Record<string, unknown>
  const g = b.generalDetails as Record<string, unknown> | undefined
  if (!g || typeof g !== "object") return null
  const date = str(g.date)
  if (!date || Number.isNaN(new Date(date).getTime())) return null

  const answersIn = (b.answers ?? {}) as Record<string, { value?: unknown; comment?: unknown }>
  const answers: SaveAuditParams["answers"] = {}
  for (const [criterionId, entry] of Object.entries(answersIn)) {
    if (!entry || typeof entry !== "object") continue
    answers[criterionId] = {
      ...(entry.value !== undefined && { value: entry.value === null ? null : String(entry.value) }),
      ...(entry.comment !== undefined && { comment: entry.comment === null ? null : String(entry.comment) }),
    }
  }

  const ids = Array.isArray(b.selectedInspectorIds) ? b.selectedInspectorIds.filter((x): x is string => typeof x === "string") : []

  return {
    generalDetails: {
      date,
      unitName: str(g.unitName),
      rabbiName: str(g.rabbiName),
      rabbiRank: str(g.rabbiRank),
      rabbiSeniority: num(g.rabbiSeniority),
      rabbiIdNumber: str(g.rabbiIdNumber),
      ncoName: str(g.ncoName),
      ncoRank: str(g.ncoRank),
      ncoSeniority: num(g.ncoSeniority),
      ncoIdNumber: str(g.ncoIdNumber),
    },
    answers,
    selectedInspectorIds: ids,
  }
}
