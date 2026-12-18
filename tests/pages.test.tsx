import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeAll, describe, expect, it } from 'vitest'
import { AppProvider } from '../src/state/AppContext'
import Calendar from '../src/pages/Calendar'
import Dashboard from '../src/pages/Dashboard'
import Employees from '../src/pages/Employees'
import Reports from '../src/pages/Reports'
import SettingsPage from '../src/pages/Settings'

beforeAll(() => {
  const m = new Map<string, string>()
  ;(globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
})

const render = (el: ReactElement) =>
  renderToString(
    <MemoryRouter>
      <AppProvider>{el}</AppProvider>
    </MemoryRouter>,
  )

describe('telas renderizam sem erro', () => {
  it('Início', () => expect(render(<Dashboard />)).toContain('Início'))
  it('Calendário', () => {
    const html = render(<Calendar />)
    expect(html).toContain('Calendário')
    expect(html).toContain('Seg')
  })
  it('Equipe lista a equipe', () => {
    const html = render(<Employees />)
    for (const n of ['Alisson', 'Douglas', 'Gleybson', 'Genildo', 'João', 'Marcos Vinicius', 'Armando', 'Geraldo', 'Thiago']) expect(html).toContain(n)
    expect(html).toContain('Alinhador')
  })
  it('Relatórios', () => {
    const html = render(<Reports />)
    expect(html).toContain('Escala mensal de todos')
    expect(html).toContain('Folgas de cada um')
    expect(html).toContain('paisagem')
  })
  it('Configurações', () => {
    const html = render(<SettingsPage />)
    expect(html).toContain('Início da escala')
    expect(html).toContain('2026-12-16')
  })
})
