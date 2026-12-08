import { expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SpecOverview, SpecSystem } from './SpecOverview'
import { SpecAudit } from './SpecPages'

const { get } = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('../auth/api', () => ({ api: { get } }))

vi.mock('../clients/useHydraStatus', () => ({
  useHydraStatus: () => ({
    error: false,
    status: {
      status: 'available', observed_version: 'v26.2.1', development_baseline: 'v26.2.0',
      spec_sha256: 'test-digest', version_probe: 'ok', health_probe: 'ok', client_list_probe: 'ok',
      write_acceptance: 'not_verified_in_this_deployment', capabilities: { client_list: { enabled: true }, audit_read: { enabled: true } },
      replicas: [
        { name: 'hydra-a', status: 'available', observed_version: 'v26.2.1', version_probe: 'ok', health_probe: 'ok', client_list_probe: 'ok', eligible: true },
        { name: 'hydra-b', status: 'unavailable', version_probe: 'unavailable', health_probe: 'unavailable', client_list_probe: 'unavailable', eligible: false },
      ],
    },
  }),
}))

it('shows the five latest events in server order and links to the full audit page', async () => {
  const items = ['client.delete', 'client.update', 'client.create', 'logout', 'login'].map((action, index) => ({
    action, timestamp: `2026-11-26T10:0${5 - index}:00Z`, outcome: index === 0 ? 'failure' : 'success',
  }))
  get.mockResolvedValueOnce({ data: { items } })
  render(<MemoryRouter><SpecOverview /></MemoryRouter>)
  const card = screen.getByRole('region', { name: '审计记录' })
  const recent = within(card).getByRole('link', { name: '查看审计' })
  expect(recent).toHaveAttribute('href', '/audit')
  const rows = await within(card).findAllByRole('listitem')
  expect(rows.map(row => within(row).getByText(/client\.|login|logout/).textContent)).toEqual(items.map(item => item.action))
  expect(within(rows[0]).getByText('失败')).toBeInTheDocument()
  expect(get).toHaveBeenLastCalledWith('/audit', { params: { limit: 5 }, signal: expect.any(AbortSignal) })
})

it('renders IPv4 and IPv6 in the audit list and shows a dash for older records without an IP', async () => {
  get.mockResolvedValueOnce({ data: { items: [
    { action: 'client.update', timestamp: '2026-11-26T10:05:00Z', outcome: 'success', source_ip: '2001:db8::5' },
    { action: 'client.create', timestamp: '2026-11-26T10:04:00Z', outcome: 'success', source_ip: '192.0.2.10' },
    { action: 'login', timestamp: '2026-11-26T10:03:00Z', outcome: 'success' },
  ] } })
  render(<MemoryRouter><SpecAudit /></MemoryRouter>)
  const header = await screen.findByRole('columnheader', { name: '客户端 IP' })
  const column = (header as HTMLTableCellElement).cellIndex
  for (const [action, ip] of [['client.update', '2001:db8::5'], ['client.create', '192.0.2.10'], ['login', '—']]) {
    const row = await screen.findByRole('row', { name: new RegExp(action) })
    expect(within(row).getAllByRole('cell')[column]).toHaveTextContent(ip)
  }
})

it('shows each Hydra replica version and health without exposing Admin URLs', () => {
  render(<MemoryRouter><SpecSystem /></MemoryRouter>)
  expect(screen.getByText('hydra-a')).toBeInTheDocument()
  expect(screen.getByText('hydra-b')).toBeInTheDocument()
  expect(screen.getByText('2 个副本')).toBeInTheDocument()
  expect(screen.getByText('已就绪')).toBeInTheDocument()
  expect(screen.getAllByText('v26.2.1').length).toBeGreaterThan(0)
  expect(screen.getByText('v26.2.0')).toBeInTheDocument()
  expect(screen.getAllByText('可用').length).toBeGreaterThan(0)
  expect(screen.getByText('已排除')).toBeInTheDocument()
  expect(screen.queryByText('Client 分页')).not.toBeInTheDocument()
  expect(screen.queryByText(/admin_base_url/)).not.toBeInTheDocument()
})
