import { createContext, useContext, useEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react'
import type { AppState } from '../domain/types'
import { loadState, reducer, saveState, type Action } from './store'

export interface SaveStatus {
  /** Última gravação bem-sucedida */
  at: Date | null
  /** Há alteração ainda não gravada */
  pending: boolean
  /** Mensagem do último erro ao gravar */
  error: string
  /** Onde os dados são gravados */
  target: 'banco' | 'navegador'
}

interface Ctx {
  state: AppState
  dispatch: Dispatch<Action>
  saved: SaveStatus
}
const AppCtx = createContext<Ctx | null>(null)

interface Props {
  children: ReactNode
  /** Estado inicial (ex.: lido do banco). Sem ele, usa o navegador. */
  initial?: AppState
  /** Grava o estado (ex.: no banco). Sem ele, grava no navegador. */
  persist?: (state: AppState) => Promise<void>
}

const saveLocal = async (s: AppState) => saveState(localStorage, s)

export function AppProvider({ children, initial, persist }: Props) {
  const target = persist ? 'banco' : 'navegador'
  const [state, dispatch] = useReducer(reducer, undefined, () => initial ?? loadState(localStorage))
  const [saved, setSaved] = useState<SaveStatus>({ at: null, pending: false, error: '', target })
  const [retry, setRetry] = useState(0)
  const first = useRef(true)
  const save = persist ?? saveLocal

  // grava a cada alteração (no banco, agrupando alterações rápidas)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setSaved((s) => ({ ...s, pending: true }))
    let alive = true
    const t = setTimeout(
      () => {
        save(state)
          .then(() => alive && setSaved({ at: new Date(), pending: false, error: '', target }))
          .catch((e: Error) => {
            if (!alive) return
            setSaved((s) => ({ ...s, pending: true, error: e.message || 'Não foi possível salvar.' }))
            setTimeout(() => alive && setRetry((n) => n + 1), 5000) // tenta de novo
          })
      },
      persist ? 600 : 0,
    )
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [state, retry]) // eslint-disable-line react-hooks/exhaustive-deps

  // avisa antes de fechar a página com alteração não gravada
  useEffect(() => {
    if (!saved.pending) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [saved.pending])

  return <AppCtx.Provider value={{ state, dispatch, saved }}>{children}</AppCtx.Provider>
}

export function useApp() {
  const c = useContext(AppCtx)
  if (!c) throw new Error('useApp fora do AppProvider')
  return c
}
