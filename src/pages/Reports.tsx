import { useMemo, useState } from 'react'
import { currentMonth, monthLabel, todayISO } from '../domain/dates'
import { MonthPicker, PageHead, useDocumentTitle } from '../components/ui'
import { REPORTS, buildReport, type ReportId } from '../reports/build'
import { exportExcel, exportPdf } from '../reports/export'
import { useApp } from '../state/AppContext'

export default function Reports() {
  useDocumentTitle('Relatórios')
  const { state } = useApp()
  const [id, setId] = useState<ReportId>('quadro')
  const [empId, setEmpId] = useState('')
  const [role, setRole] = useState('')
  const [month, setMonth] = useState(currentMonth())
  const [date, setDate] = useState(todayISO())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const f = { empId, role, month, date }
  const report = useMemo(() => buildReport(id, state, f), [id, state, empId, role, month, date]) // eslint-disable-line react-hooks/exhaustive-deps
  const fileName = id === 'diaria' ? `escala-dia-${date}` : `${id}-${month}`
  const hint = REPORTS.find((r) => r.id === id)!.hint

  const run = async (fn: typeof exportExcel, rep = report, name = fileName) => {
    setBusy(true)
    setErr('')
    try {
      await fn(rep, name)
    } catch {
      setErr('Não foi possível gerar o arquivo. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }
  /** PDF em paisagem de um relatório específico, para o mês e filtros escolhidos */
  const quickPdf = (rid: ReportId) => run(exportPdf, buildReport(rid, state, { ...f }), `${rid}-${month}`)

  return (
    <>
      <PageHead title="Relatórios" subtitle={hint}>
        <button className="accent" disabled={busy} onClick={() => run(exportExcel)}>⬇ Excel</button>
        <button className="primary" disabled={busy} onClick={() => run(exportPdf)}>⬇ PDF (paisagem)</button>
      </PageHead>
      {err && <div className="alert danger">{err}</div>}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <h2>Baixar PDF em paisagem ({monthLabel(month)})</h2>
        <div className="row">
          <button className="primary" disabled={busy} onClick={() => quickPdf('quadro')}>⬇ Escala mensal de todos</button>
          <button className="primary" disabled={busy} onClick={() => quickPdf('folgas')}>⬇ Folgas de cada um</button>
          <button className="primary" disabled={busy} onClick={() => quickPdf('individual')}>⬇ Uma página por pessoa</button>
        </div>
        <p className="muted">Usa o mês e os filtros de função e pessoa escolhidos abaixo. Para enviar a uma pessoa só, escolha o nome dela.</p>
      </div>
      <div className="tabs">
        {REPORTS.map((r) => <button key={r.id} className={id === r.id ? 'active' : ''} onClick={() => setId(r.id)}>{r.label}</button>)}
      </div>
      <div className="card row" style={{ marginBottom: '1rem' }}>
        <select value={role} onChange={(e) => { setRole(e.target.value); setEmpId('') }} aria-label="Função">
          <option value="">Todas as funções</option>
          {state.settings.roles.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select value={empId} onChange={(e) => setEmpId(e.target.value)} aria-label="Pessoa">
          <option value="">Todas as pessoas</option>
          {state.employees.filter((e) => e.active && (!role || e.role === role)).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        {id === 'diaria' ? (
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Data" />
        ) : (
          <MonthPicker value={month} onChange={setMonth} />
        )}
      </div>
      {report.sections.map((sec, k) => (
        <div key={k} className="card table-wrap" style={{ marginBottom: '1rem' }}>
          <h2>{sec.title}</h2>
          {sec.note && <p className="muted">{sec.note}</p>}
          <table className={sec.head.length > 12 ? 'matrix' : ''}>
            <thead><tr>{sec.head.map((h, i) => <th key={i} style={{ whiteSpace: 'pre-line' }}>{h}</th>)}</tr></thead>
            <tbody>
              {sec.body.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => {
                    const fill = sec.fills?.[i]?.[j]
                    return <td key={j} style={fill ? { background: `#${fill}`, color: '#222' } : undefined}>{c}</td>
                  })}
                </tr>
              ))}
              {!sec.body.length && <tr><td colSpan={sec.head.length} className="muted">Sem dados.</td></tr>}
            </tbody>
          </table>
        </div>
      ))}
      {!report.sections.length && <p className="muted">Sem dados para os filtros selecionados.</p>}
    </>
  )
}
