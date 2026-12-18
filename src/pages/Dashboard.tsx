import { useMemo } from 'react'
import { WEEKDAYS, WEEKDAYS_SHORT, addDays, fmtMin, formatBR, parseISO, todayISO } from '../domain/dates'
import { makeSchedule, weeklyMinutes } from '../domain/schedule'
import { PageHead, Stat, TeamAlert, usePeopleFilter, useDocumentTitle } from '../components/ui'
import { useApp } from '../state/AppContext'

export default function Dashboard() {
  useDocumentTitle('Início')
  const { state } = useApp()
  const { settings } = state
  const { list, control } = usePeopleFilter()
  const sched = useMemo(() => makeSchedule(state), [state])
  const today = todayISO()
  const started = today >= settings.startDate
  const open = settings.week[parseISO(today).getDay()].open
  const working = list.filter((e) => sched.info(e, today).status === 'work')
  const off = list.filter((e) => sched.info(e, today).status === 'off')

  const upcoming = Array.from({ length: 8 }, (_, i) => addDays(today, i))
    .filter((d) => d >= settings.startDate && settings.week[parseISO(d).getDay()].open)
    .map((d) => ({ d, names: list.filter((e) => sched.info(e, d).status === 'off').map((e) => e.name), issues: sched.coverage(d) }))

  const alerts = upcoming.flatMap((u) => u.issues)

  return (
    <>
      <PageHead title="Início" subtitle={`${WEEKDAYS[parseISO(today).getDay()]}, ${formatBR(today)}`}>{control}</PageHead>
      <TeamAlert issues={sched.teamIssues()} />
      {!started && <div className="alert">A escala começa em {formatBR(settings.startDate)}.</div>}
      {alerts.slice(0, 3).map((i) => (
        <div key={i.date + i.role} className="alert danger">⚠ {formatBR(i.date)}: só {i.working} {i.role} trabalhando (mínimo {i.min})</div>
      ))}
      <div className="grid stats">
        <Stat label="Funcionários ativos" value={list.length} variant="primary" />
        <Stat label="Trabalhando hoje" value={started && open ? working.length : 0} />
        <Stat label="De folga hoje" value={started && open ? off.length : started ? list.length : 0} />
        <Stat label="Horas por semana" value={fmtMin(weeklyMinutes(settings))} variant="accent" />
      </div>
      <div className="grid two">
        <div className="card">
          <h2>Hoje</h2>
          {started && open ? (
            <>
              <p><strong>Folga:</strong> {off.length ? off.map((e) => e.name).join(', ') : 'ninguém'}</p>
              <p><strong>Trabalhando:</strong> {working.map((e) => e.name).join(', ') || 'ninguém'}</p>
            </>
          ) : (
            <p className="muted">{started ? 'Oficina fechada hoje. Folga para todos.' : 'Antes do início da escala.'}</p>
          )}
        </div>
        <div className="card">
          <h2>Próximos dias</h2>
          {upcoming.length ? upcoming.map((u) => (
            <p key={u.d}>
              <span className="badge off">{WEEKDAYS_SHORT[parseISO(u.d).getDay()]} {formatBR(u.d).slice(0, 5)}</span>{' '}
              {u.names.length ? u.names.join(', ') : <span className="muted">ninguém de folga</span>}
            </p>
          )) : <p className="muted">Nada programado.</p>}
        </div>
      </div>
    </>
  )
}
