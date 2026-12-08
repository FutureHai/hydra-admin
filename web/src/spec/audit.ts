import { api } from '../auth/api'

export type AuditEvent = {
  timestamp: string; request_id?: string; actor?: string; source_ip?: string; action: string
  target_type?: string; target_id?: string; outcome: string; hydra_status?: number; changed_fields?: string[]
}

export type AuditFilters = { from?: string; to?: string; action?: string; client_id?: string }
export type AuditPage = { items: AuditEvent[]; limit: number; has_more: boolean; scan_truncated: boolean; parse_errors: number; next_cursor?: string }

export async function getAuditPage(params: AuditFilters & { limit: number; cursor?: string }, signal: AbortSignal) {
  const response = await api.get<AuditPage>('/audit', { params, signal })
  return response.data
}

export function formatAuditTime(timestamp: string) {
  return new Date(timestamp).toLocaleString('zh-CN')
}
