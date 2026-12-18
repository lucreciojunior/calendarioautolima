import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AppState } from '../domain/types'
import { SessionError, fetchState, isConfigured, logout, me, pushState, type User } from '../lib/api'
import { AppProvider } from '../state/AppContext'
import { loadState, normalize } from '../state/store'
import Login from './Login'

const TOKEN_KEY = 'autolima:session'

interface AuthCtx {
  user: User
  token: string
  signOut: () => void
  setUser: (u: User) => void
}
const Auth = createContext<AuthCtx | null>(null)

/** Usuário logado (ou null fora da sessão, ex.: testes). */
export const useAuth = () => useContext(Auth)

const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export default function Session({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(readToken)
  const [user, setUser] = useState<User | null>(null)
  const [initial, setInitial] = useState<AppState | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const signOut = useCallback(() => {
    const t = readToken()
    localStorage.removeItem(TOKEN_KEY)
    if (t) logout(t).catch(() => undefined)
    setToken(null)
    setUser(null)
    setInitial(null)
  }, [])

  // ao entrar: confere a sessão e carrega os dados do banco
  useEffect(() => {
    if (!token) return
    let alive = true
    setError('')
    ;(async () => {
      try {
        const [u, remote] = await Promise.all([me(token), fetchState(token)])
        let state: AppState
        if (remote?.data) {
          state = normalize(remote.data)
        } else {
          // banco vazio: usa o que estava neste navegador (ou a escala padrão) e grava no banco
          state = loadState(localStorage)
          await pushState(token, state)
        }
        if (!alive) return
        setUser(u)
        setInitial(state)
      } catch (e) {
        if (!alive) return
        if (e instanceof SessionError) signOut()
        else setError((e as Error).message)
      }
    })()
    return () => {
      alive = false
    }
  }, [token, attempt, signOut])

  if (!isConfigured) return <SetupNeeded />
  if (!token)
    return (
      <Login
        onLogin={(t, u) => {
          localStorage.setItem(TOKEN_KEY, t)
          setUser(u)
          setToken(t)
        }}
      />
    )
  if (error)
    return (
      <Center>
        <h1>Não foi possível carregar a escala</h1>
        <p className="muted">{error}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="primary" onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</button>
          <button onClick={signOut}>Sair</button>
        </div>
      </Center>
    )
  if (!user || !initial)
    return (
      <Center>
        <p className="muted">Carregando a escala…</p>
      </Center>
    )

  const persist = async (s: AppState) => {
    try {
      await pushState(token, s)
    } catch (e) {
      if (e instanceof SessionError) signOut()
      throw e
    }
  }

  return (
    <Auth.Provider value={{ user, token, signOut, setUser }}>
      <AppProvider initial={initial} persist={persist}>
        {children}
      </AppProvider>
    </Auth.Provider>
  )
}

export function Center({ children }: { children: ReactNode }) {
  return (
    <div className="login-page">
      <div className="card login-card" style={{ textAlign: 'center' }}>
        <img className="login-logo" src="/logo-marca.png" alt="Auto Lima" />
        {children}
      </div>
    </div>
  )
}

function SetupNeeded() {
  return (
    <Center>
      <h1>Banco de dados não configurado</h1>
      <p className="muted" style={{ textAlign: 'left' }}>
        Informe as variáveis <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>:
        no computador, no arquivo <code>.env.local</code> (veja <code>.env.example</code>); na Vercel, em Settings → Environment Variables.
        Depois reinicie o sistema.
      </p>
    </Center>
  )
}
