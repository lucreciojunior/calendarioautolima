import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { AppState } from '../domain/types'

/**
 * Acesso ao banco (Supabase). O site só chama as funções app_* criadas em supabase/schema.sql;
 * as tabelas ficam bloqueadas para acesso direto.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = !!(url && key)

let client: SupabaseClient | null = null
const db = () => (client ??= createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } }))

/** Sessão inválida ou expirada: é preciso entrar de novo. */
export class SessionError extends Error {}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  let res
  try {
    res = await db().rpc(fn, args)
  } catch {
    throw new Error('Sem conexão com o banco de dados. Verifique a internet.')
  }
  const { data, error } = res
  if (error) {
    if (error.code === '28000') throw new SessionError(error.message)
    if (/fetch|network/i.test(error.message)) throw new Error('Sem conexão com o banco de dados. Verifique a internet.')
    throw new Error(error.message || 'Falha ao falar com o banco de dados.')
  }
  return data as T
}

export interface User {
  username: string
  must_change: boolean
}

export async function login(username: string, password: string): Promise<User & { token: string }> {
  const r = await call<(User & { token: string }) | { error: string }>('app_login', { p_username: username, p_password: password })
  if (!r || 'error' in r) throw new Error((r && 'error' in r && r.error) || 'Usuário ou senha inválidos.')
  return r
}

export const me = (token: string) => call<User>('app_me', { p_token: token })

export const logout = (token: string) => call<void>('app_logout', { p_token: token })

export const fetchState = (token: string) =>
  call<{ data: AppState; updated_at: string; updated_by: string | null } | null>('app_get_state', { p_token: token })

export const pushState = (token: string, state: AppState) => call<string>('app_save_state', { p_token: token, p_data: state })

export const changePassword = (token: string, oldPassword: string, newPassword: string) =>
  call<void>('app_change_password', { p_token: token, p_old: oldPassword, p_new: newPassword })
