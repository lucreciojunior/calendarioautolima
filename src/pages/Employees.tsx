import { useMemo, useState } from 'react'
import { WEEKDAYS, fmtMin, formatBR, parseISO, todayISO } from '../domain/dates'
import { makeSchedule, validFirstOff, weeklyMinutes } from '../domain/schedule'
import type { Employee } from '../domain/types'
import { Field, Modal, PageHead, TeamAlert, useDocumentTitle } from '../components/ui'
import { useApp } from '../state/AppContext'

const blank = (role: string, firstOff: string): Employee => ({ id: '', name: '', role, active: true, firstOff, notes: '' })

export default function Employees() {
  useDocumentTitle('Equipe')
  const { state, dispatch } = useApp()
  const { settings } = state
  const [editing, setEditing] = useState<Employee | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showInactive, setShowInactive] = useState(true)
  const today = todayISO()
  const sched = useMemo(() => makeSchedule(state), [state])

  const list = state.employees.filter((e) => showInactive || e.active)
  const weekly = fmtMin(weeklyMinutes(settings))

  const open = (e: Employee) => {
    setErrors({})
    setEditing(e)
  }
  const openNew = () => {
    const role = settings.roles[0] ?? ''
    open(blank(role, sched.suggestFirstOff(role, today)))
  }
  const save = () => {
    if (!editing) return
    const clean = { ...editing, name: editing.name.trim() }
    const err: Record<string, string> = {}
    if (clean.name.length < 2) err.name = 'Informe o nome.'
    if (!clean.role) err.role = 'Selecione a função.'
    if (!validFirstOff(clean.firstOff, settings)) err.firstOff = 'Escolha um dia útil (segunda a sexta, oficina aberta).'
    setErrors(err)
    if (Object.keys(err).length) return
    dispatch({ type: 'employee/save', employee: { ...clean, id: clean.id || crypto.randomUUID() } })
    setEditing(null)
  }
  const set = <K extends keyof Employee>(k: K, v: Employee[K]) => setEditing((e) => e && { ...e, [k]: v })

  // aviso: outra pessoa da mesma função folgaria no mesmo dia
  const clash = useMemo(() => {
    if (!editing || !editing.active || !validFirstOff(editing.firstOff, settings)) return []
    const others = state.employees.filter((e) => e.id !== editing.id)
    const temp = makeSchedule({ ...state, employees: [...others, { ...editing, id: editing.id || '__novo__' }] })
    return temp.sharesDay({ ...editing, id: editing.id || '__novo__' })
  }, [editing, state, settings])

  return (
    <>
      <PageHead title="Equipe" subtitle={`${state.employees.filter((e) => e.active).length} ativos. Cada pessoa folga 1 dia útil por semana (segunda a sábado), e o dia muda de uma semana para a outra.`}>
        <label className="row"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Mostrar inativos</label>
        <button className="primary" onClick={openNew}>+ Novo funcionário</button>
      </PageHead>
      <TeamAlert issues={sched.teamIssues()} />
      <div className="card table-wrap">
        <table>
          <thead>
            <tr><th>Nome</th><th>Função</th><th>Status</th><th>1ª folga</th><th>Próxima folga</th><th>Horas por semana</th><th>Observações</th><th /></tr>
          </thead>
          <tbody>
            {list.map((e) => {
              const next = e.active ? sched.nextOff(e, today) : null
              return (
                <tr key={e.id} style={{ opacity: e.active ? 1 : 0.55 }}>
                  <td><strong>{e.name}</strong></td>
                  <td>{e.role}</td>
                  <td><span className={`badge ${e.active ? 'work' : 'sun'}`}>{e.active ? 'Ativo' : 'Inativo'}</span></td>
                  <td>{e.firstOff ? formatBR(e.firstOff) : '—'}</td>
                  <td>{next ? `${WEEKDAYS[parseISO(next).getDay()]} ${formatBR(next).slice(0, 5)}` : '—'}</td>
                  <td>{e.active ? weekly : '—'}</td>
                  <td style={{ whiteSpace: 'normal', maxWidth: 200 }}>{e.notes}</td>
                  <td className="row">
                    <button className="small" onClick={() => open(e)}>Editar</button>
                    <button className="small" onClick={() => dispatch({ type: 'employee/save', employee: { ...e, active: !e.active } })}>{e.active ? 'Desativar' : 'Ativar'}</button>
                    <button className="small danger" onClick={() => confirm(`Excluir ${e.name}? Prefira desativar.`) && dispatch({ type: 'employee/remove', id: e.id })}>Excluir</button>
                  </td>
                </tr>
              )
            })}
            {!list.length && <tr><td colSpan={8} className="muted">Nenhum funcionário cadastrado.</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing.id ? 'Editar funcionário' : 'Novo funcionário'} onClose={() => setEditing(null)}>
          <div className="form-grid">
            <Field label="Nome" error={errors.name}>
              <input value={editing.name} onChange={(e) => set('name', e.target.value)} autoFocus />
            </Field>
            <Field label="Função" error={errors.role}>
              <select value={editing.role} onChange={(e) => set('role', e.target.value)}>
                {settings.roles.map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select value={editing.active ? '1' : '0'} onChange={(e) => set('active', e.target.value === '1')}>
                <option value="1">Ativo</option>
                <option value="0">Inativo</option>
              </select>
            </Field>
            <Field label="Data da 1ª folga" error={errors.firstOff}>
              <input type="date" value={editing.firstOff} onChange={(e) => set('firstOff', e.target.value)} />
            </Field>
          </div>
          {clash.length > 0 && (
            <div className="alert" style={{ marginTop: '.75rem' }}>
              ⚠ {clash.map((c) => c.name).join(', ')} ({editing.role}) folga no mesmo dia em todas as semanas. Escolha outro dia da semana para não ficar desfalcado.
            </div>
          )}
          <div style={{ marginTop: '.75rem' }}>
            <Field label="Observações">
              <textarea rows={2} style={{ width: '100%' }} value={editing.notes} onChange={(e) => set('notes', e.target.value)} />
            </Field>
          </div>
          <p className="muted">A 1ª folga define o lugar da pessoa no rodízio. Antes dela a pessoa trabalha; depois, folga 1 dia útil por semana, mudando o dia a cada semana.</p>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button onClick={() => setEditing(null)}>Cancelar</button>
            <button className="primary" onClick={save}>Salvar</button>
          </div>
        </Modal>
      )}
    </>
  )
}
