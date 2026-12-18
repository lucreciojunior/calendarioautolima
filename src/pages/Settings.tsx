import { useEffect, useRef, useState } from 'react'
import { WEEKDAYS, fmtMin } from '../domain/dates'
import { defaultSettings } from '../domain/defaults'
import { teamNeeded, weeklyMinutes } from '../domain/schedule'
import type { Settings } from '../domain/types'
import { PageHead, Field, useDocumentTitle } from '../components/ui'
import { useApp } from '../state/AppContext'
import { normalize } from '../state/store'
import { useAuth } from '../auth/Session'
import { changePassword } from '../lib/api'

export default function SettingsPage() {
  useDocumentTitle('Configurações')
  const { state, dispatch } = useApp()
  const [s, setS] = useState<Settings>(state.settings)
  const [newRole, setNewRole] = useState('')
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const auth = useAuth()
  const [pw, setPw] = useState({ old: '', new1: '', new2: '' })
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  const submitPw = async () => {
    if (!auth) return
    if (pw.new1.length < 6) return setPwMsg({ ok: false, text: 'A nova senha precisa ter pelo menos 6 caracteres.' })
    if (pw.new1 !== pw.new2) return setPwMsg({ ok: false, text: 'A confirmação não confere com a nova senha.' })
    setPwBusy(true)
    try {
      await changePassword(auth.token, pw.old, pw.new1)
      auth.setUser({ ...auth.user, must_change: false })
      setPw({ old: '', new1: '', new2: '' })
      setPwMsg({ ok: true, text: 'Senha alterada.' })
    } catch (e) {
      setPwMsg({ ok: false, text: (e as Error).message })
    } finally {
      setPwBusy(false)
    }
  }

  const setDay = (i: number, patch: Partial<Settings['week'][number]>) =>
    setS({ ...s, week: s.week.map((d, j) => (j === i ? { ...d, ...patch } : d)) })
  const dirty = JSON.stringify(s) !== JSON.stringify(state.settings)
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])
  const invalid = s.week.some((d) => d.open && (!d.start || !d.end || d.start >= d.end)) || !s.startDate

  const save = () => {
    if (invalid) return setMsg('Verifique a data de início e os horários (a entrada deve ser antes da saída).')
    dispatch({ type: 'settings/set', settings: s })
    setMsg('Configurações salvas.')
  }
  const addRole = () => {
    const r = newRole.trim()
    if (!r || s.roles.includes(r)) return
    setS({ ...s, roles: [...s.roles, r], minByRole: { ...s.minByRole, [r]: 0 } })
    setNewRole('')
  }
  const backup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: `escala-backup-${new Date().toISOString().slice(0, 10)}.json` }).click()
    URL.revokeObjectURL(url)
  }
  const restore = async (f?: File) => {
    if (!f) return
    try {
      const data = JSON.parse(await f.text())
      if (!Array.isArray(data.employees)) throw new Error()
      if (confirm('Substituir todos os dados atuais pelo backup?')) {
        dispatch({ type: 'state/replace', state: normalize(data) })
        setS(normalize(data).settings)
        setMsg('Backup restaurado.')
      }
    } catch {
      setMsg('Arquivo de backup inválido.')
    }
    if (file.current) file.current.value = ''
  }
  const num = (v: string) => Math.max(0, Number(v) || 0)

  return (
    <>
      <PageHead title="Configurações" subtitle="Início da escala, horários, mínimos por função e backup">
        <button className="primary" onClick={save}>{dirty ? 'Salvar alterações' : 'Salvo'}</button>
      </PageHead>
      {dirty && <div className="alert">Você tem alterações que ainda <strong>não foram salvas</strong>. Clique em "Salvar alterações" para aplicar.</div>}
      {msg && <div className="alert" role="status">{msg}</div>}

      <div className="grid two" style={{ marginBottom: '1rem' }}>
        <div className="card">
          <h2>Início da escala</h2>
          <Field label="Primeiro dia da escala">
            <input type="date" value={s.startDate} onChange={(e) => setS({ ...s, startDate: e.target.value })} />
          </Field>
          <p className="muted">A escala gira por semana (segunda a sábado): cada pessoa folga 1 dia útil por semana. Dias antes desta data ficam em branco.</p>
          <p className="muted">De uma semana para a outra o dia de folga muda, e cada função muda num passo diferente. Assim as mesmas pessoas não folgam sempre juntas. A ordem das funções ao lado define o passo.</p>
          <p className="muted">Domingo é folga para todos e no sábado todos trabalham. Horas por semana de quem folga 1 dia útil: <strong>{fmtMin(weeklyMinutes(s))}</strong>.</p>
        </div>
        <div className="card">
          <h2>Funções e mínimo de pessoas trabalhando por dia</h2>
          {s.roles.map((r) => (
            <div key={r} className="row" style={{ marginBottom: '.5rem' }}>
              <span style={{ minWidth: 110 }}><strong>{r}</strong></span>
              <input type="number" min={0} style={{ width: 80 }} value={s.minByRole[r] ?? 0} aria-label={`Mínimo de ${r}`}
                onChange={(e) => setS({ ...s, minByRole: { ...s.minByRole, [r]: num(e.target.value) } })} />
              <span className="muted">trabalhando por dia{(s.minByRole[r] ?? 0) > 0 && <> · equipe de {teamNeeded(s.minByRole[r])}+</>}</span>
              {!state.employees.some((e) => e.role === r) && (
                <button className="small danger" onClick={() => setS({ ...s, roles: s.roles.filter((x) => x !== r) })}>Remover</button>
              )}
            </div>
          ))}
          <div className="row">
            <input placeholder="Nova função" value={newRole} onChange={(e) => setNewRole(e.target.value)} />
            <button onClick={addRole}>Adicionar</button>
          </div>
          <p className="muted">Mínimo 0 = sem alerta (use para funções com 1 pessoa). O sistema avisa quando a equipe ativa tem menos pessoas que o mínimo + 1 (uma folga por dia). Ex.: mínimo 4 → precisa de 5 mecânicos.</p>
        </div>
      </div>

      <div className="card table-wrap" style={{ marginBottom: '1rem' }}>
        <h2>Horário da oficina</h2>
        <table>
          <thead><tr><th>Dia</th><th>Aberto</th><th>Entrada</th><th>Saída</th><th>Intervalo (min)</th></tr></thead>
          <tbody>
            {[1, 2, 3, 4, 5, 6, 0].map((i) => (
              <tr key={i}>
                <td><strong>{WEEKDAYS[i]}</strong></td>
                <td><input type="checkbox" checked={s.week[i].open} onChange={(e) => setDay(i, { open: e.target.checked })} aria-label={`${WEEKDAYS[i]} aberto`} /></td>
                <td><input type="time" disabled={!s.week[i].open} value={s.week[i].start} onChange={(e) => setDay(i, { start: e.target.value })} /></td>
                <td><input type="time" disabled={!s.week[i].open} value={s.week[i].end} onChange={(e) => setDay(i, { end: e.target.value })} /></td>
                <td><input type="number" min={0} max={240} disabled={!s.week[i].open} value={s.week[i].breakMin} onChange={(e) => setDay(i, { breakMin: num(e.target.value) })} style={{ width: 90 }} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {auth && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <h2>Conta ({auth.user.username})</h2>
          <div className="form-grid">
            <Field label="Senha atual">
              <input type="password" autoComplete="current-password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} />
            </Field>
            <Field label="Nova senha (mín. 6)">
              <input type="password" autoComplete="new-password" value={pw.new1} onChange={(e) => setPw({ ...pw, new1: e.target.value })} />
            </Field>
            <Field label="Confirmar nova senha">
              <input type="password" autoComplete="new-password" value={pw.new2} onChange={(e) => setPw({ ...pw, new2: e.target.value })} />
            </Field>
          </div>
          {pwMsg && <div className={`alert ${pwMsg.ok ? '' : 'danger'}`} style={{ marginTop: '.75rem' }}>{pwMsg.text}</div>}
          <div className="row" style={{ marginTop: '.75rem' }}>
            <button className="primary" disabled={pwBusy || !pw.old || !pw.new1} onClick={submitPw}>{pwBusy ? 'Alterando…' : 'Trocar senha'}</button>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Dados</h2>
        <p className="muted">
          {auth
            ? 'Os dados ficam no banco de dados (Supabase) e aparecem em qualquer computador ou celular depois de entrar. O backup é uma cópia extra em arquivo.'
            : 'Os dados ficam salvos neste navegador. Faça backup de vez em quando e use-o para levar os dados a outro computador.'}
        </p>
        <div className="row">
          <button onClick={backup}>Baixar backup (.json)</button>
          <button onClick={() => file.current?.click()}>Restaurar backup</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => restore(e.target.files?.[0])} />
          <button className="danger" onClick={() => confirm('Apagar tudo e voltar à equipe e escala iniciais?') && (dispatch({ type: 'state/reset' }), setS(defaultSettings()), setMsg('Dados reiniciados.'))}>Restaurar dados iniciais</button>
        </div>
      </div>
    </>
  )
}
