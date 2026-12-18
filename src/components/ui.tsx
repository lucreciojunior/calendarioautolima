import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Employee } from '../domain/types'
import type { TeamIssue } from '../domain/schedule'
import { useApp } from '../state/AppContext'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="small" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      {label}
      {children}
      {error && <span className="err">{error}</span>}
    </label>
  )
}

export function Stat({ label, value, variant = '' }: { label: string; value: ReactNode; variant?: string }) {
  return (
    <div className={`card stat ${variant}`}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
    </div>
  )
}

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      <div className="row">{children}</div>
    </div>
  )
}

export function StatusBadge({ status }: { status: 'work' | 'off' }) {
  return <span className={`badge ${status}`}>{status === 'work' ? 'Trabalhando' : 'Folga'}</span>
}

export function MonthPicker({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  const [y, m] = value.split('-').map(Number)
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1)
    onChange(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return (
    <div className="row month-picker">
      <button className="year-btn" onClick={() => shift(-12)} aria-label="Ano anterior" title="Ano anterior">«</button>
      <button onClick={() => shift(-1)} aria-label="Mês anterior">‹</button>
      <input type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Mês" />
      <button onClick={() => shift(1)} aria-label="Próximo mês">›</button>
      <button className="year-btn" onClick={() => shift(12)} aria-label="Próximo ano" title="Próximo ano">»</button>
    </div>
  )
}

export const useDocumentTitle = (t: string) =>
  useEffect(() => {
    document.title = `${t} · Auto Lima Calendário`
  }, [t])

/** Filtro por pessoa e função. Devolve o controle e a lista de funcionários ativos filtrados. */
export function usePeopleFilter() {
  const { state } = useApp()
  const [empId, setEmpId] = useState('')
  const [role, setRole] = useState('')
  const list: Employee[] = useMemo(
    () => state.employees.filter((e) => e.active && (!empId || e.id === empId) && (!role || e.role === role)),
    [state.employees, empId, role],
  )
  const control = (
    <>
      <select value={role} onChange={(e) => { setRole(e.target.value); setEmpId('') }} aria-label="Filtrar por função">
        <option value="">Todas as funções</option>
        {state.settings.roles.map((r) => <option key={r}>{r}</option>)}
      </select>
      <select value={empId} onChange={(e) => setEmpId(e.target.value)} aria-label="Filtrar por pessoa">
        <option value="">Todas as pessoas</option>
        {state.employees.filter((e) => e.active && (!role || e.role === role)).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
    </>
  )
  return { list, control, empId, role }
}

/** Aviso quando a equipe ativa de uma função está abaixo do necessário. */
export function TeamAlert({ issues }: { issues: TeamIssue[] }) {
  if (!issues.length) return null
  return (
    <>
      {issues.map((t) => (
        <div key={t.role} className="alert danger">
          ⚠ Equipe de {t.role} abaixo do mínimo: {t.have} de {t.need} pessoas. Com menos de {t.need} fica faltando gente nos dias de folga.
        </div>
      ))}
    </>
  )
}
