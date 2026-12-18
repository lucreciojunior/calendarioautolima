import { useMemo, useState } from 'react'
import { WEEKDAYS, WEEKDAYS_SHORT, currentMonth, daysOfMonth, formatBR, parseISO, todayISO } from '../domain/dates'
import { makeSchedule } from '../domain/schedule'
import { Modal, MonthPicker, PageHead, StatusBadge, TeamAlert, usePeopleFilter, useDocumentTitle } from '../components/ui'
import { useApp } from '../state/AppContext'

export default function Calendar() {
  useDocumentTitle('Calendário')
  const { state, dispatch } = useApp()
  const { settings } = state
  const [month, setMonth] = useState(currentMonth())
  const [selected, setSelected] = useState<string | null>(null)
  const { list, control } = usePeopleFilter()
  const sched = useMemo(() => makeSchedule(state), [state])
  const dates = daysOfMonth(month)
  const today = todayISO()
  const lead = (parseISO(dates[0]).getDay() + 6) % 7
  const single = list.length === 1

  const cells = dates.map((date) => {
    const infos = list.map((e) => ({ e, i: sched.info(e, date) }))
    return {
      date,
      weekday: parseISO(date).getDay(),
      pre: date < settings.startDate,
      working: infos.filter((x) => x.i.status === 'work').length,
      offNames: infos.filter((x) => x.i.status === 'off').map((x) => x.e.name),
      issues: sched.coverage(date),
      first: infos[0]?.i,
    }
  })
  const selWd = selected ? parseISO(selected).getDay() : 0
  const selPre = !!selected && selected < settings.startDate

  return (
    <>
      <PageHead title="Calendário" subtitle={`Escala iniciada em ${formatBR(settings.startDate)}. Clique em um dia para ver e ajustar.`}>
        {control}
        <MonthPicker value={month} onChange={setMonth} />
      </PageHead>
      <TeamAlert issues={sched.teamIssues()} />
      <div className="legend">
        <span className="badge work">Trabalhando</span>
        <span className="badge off">Folga</span>
        <span className="badge sat">Sábado</span>
        <span className="badge sun">Domingo</span>
        <span className="badge yellow">⚠ Abaixo do mínimo</span>
      </div>
      <div className="cal">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => <div key={d} className="cal-head">{d}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`e${i}`} className="cal-day empty" />)}
        {cells.map((c) => {
          const rule = settings.week[c.weekday]
          const cls = c.pre ? 'pre' : c.weekday === 6 ? 'sat' : c.weekday === 0 ? 'sun' : ''
          return (
            <button key={c.date} className={`cal-day ${cls} ${c.date === today ? 'today' : ''}`} onClick={() => setSelected(c.date)}
              aria-label={`${WEEKDAYS[c.weekday]}, ${formatBR(c.date)}`}>
              <div className="cal-num">
                <span>{Number(c.date.slice(8))}</span>
                {c.issues.length > 0 && <span title="Cobertura abaixo do mínimo">⚠️</span>}
              </div>
              {c.pre ? (
                <span className="cal-hours">antes do início</span>
              ) : !rule.open ? (
                <span className="chip off">Folga geral</span>
              ) : single ? (
                <span className={`chip ${c.first?.status}`}>{c.first?.status === 'work' ? 'Trabalha' : 'Folga'}</span>
              ) : (
                <>
                  <span className="chip work">{c.working} trabalham</span>
                  <span className="cal-names">{c.offNames.length ? `Folga: ${c.offNames.join(', ')}` : 'Ninguém de folga'}</span>
                </>
              )}
            </button>
          )
        })}
      </div>

      {/* no celular: lista dos dias com quem folga (o calendário fica pequeno) */}
      <div className="mobile-only">
        <h2 style={{ marginTop: '1rem' }}>{single ? `Folgas de ${list[0].name}` : 'Folgas do mês'}</h2>
        <div className="day-list">
          {cells
            .filter((c) => !c.pre && settings.week[c.weekday].open && (single ? c.first?.status === 'off' : true))
            .map((c) => (
              <button key={c.date} className={`card ${c.weekday === 6 ? 'sat' : ''} ${c.date === today ? 'today' : ''}`} onClick={() => setSelected(c.date)}>
                <span className="dl-date">
                  {formatBR(c.date).slice(0, 5)}
                  <small>{WEEKDAYS_SHORT[c.weekday]}</small>
                </span>
                <span>
                  {c.issues.length > 0 && '⚠ '}
                  {c.offNames.length ? <span className="dl-names">{c.offNames.join(', ')}</span> : <span className="muted">Ninguém de folga</span>}
                  {!single && <span className="muted"> · {c.working} trabalham</span>}
                </span>
              </button>
            ))}
        </div>
      </div>

      {selected && (
        <Modal title={`${WEEKDAYS[selWd]}, ${formatBR(selected)}`} onClose={() => setSelected(null)}>
          {sched.coverage(selected).map((i) => (
            <div key={i.role} className="alert danger">⚠ Faltando gente: só {i.working} {i.role} trabalhando (mínimo {i.min})</div>
          ))}
          {selPre ? (
            <p className="muted">Este dia é anterior ao início da escala ({formatBR(settings.startDate)}).</p>
          ) : (
            <>
              <p className="muted">Oficina: {settings.week[selWd].open ? `${settings.week[selWd].start} às ${settings.week[selWd].end}` : 'fechada'}</p>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Nome</th><th>Função</th><th>Entrada</th><th>Saída</th><th>Intervalo</th><th>Status</th><th /></tr></thead>
                  <tbody>
                    {list.map((e) => {
                      const i = sched.info(e, selected)
                      const w = i.status === 'work'
                      return (
                        <tr key={e.id}>
                          <td><strong>{e.name}</strong></td>
                          <td>{e.role}</td>
                          <td>{w ? i.start : '—'}</td>
                          <td>{w ? i.end : '—'}</td>
                          <td>{w ? (i.breakMin ? `${i.breakMin} min` : 'Sem intervalo') : '—'}</td>
                          <td><StatusBadge status={i.status} />{i.manual && <span title="Ajuste manual"> ✎</span>}</td>
                          <td className="row">
                            {settings.week[selWd].open && (
                              <>
                                <button className="small" onClick={() => dispatch({ type: 'override', empId: e.id, date: selected, status: w ? 'off' : 'work' })}>{w ? 'Dar folga' : 'Escalar'}</button>
                                {i.manual && <button className="small" onClick={() => dispatch({ type: 'override', empId: e.id, date: selected, status: null })}>Desfazer</button>}
                              </>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
