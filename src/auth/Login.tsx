import { useState, type FormEvent } from 'react'
import { login, type User } from '../lib/api'

export default function Login({ onLogin }: { onLogin: (token: string, user: User) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return setError('Informe usuário e senha.')
    setBusy(true)
    setError('')
    try {
      const r = await login(username.trim(), password)
      onLogin(r.token, { username: r.username, must_change: r.must_change })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={submit} noValidate>
        <img className="login-logo" src="/logo-autolima.png" alt="Auto Lima Peças e Serviços — Fone 3456-1001 — @autolimapecaseservicos" />
        <h1 style={{ textAlign: 'center' }}>Calendário de folgas</h1>
        <p className="muted" style={{ textAlign: 'center', margin: 0 }}>Entre com seu usuário e senha</p>
        <label className="field">
          Usuário
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
        </label>
        <label className="field">
          Senha
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <div className="alert danger" role="alert">{error}</div>}
        <button className="primary" type="submit" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
