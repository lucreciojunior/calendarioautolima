import { defaultSettings, defaultState } from '../domain/defaults'
import { overrideKey } from '../domain/schedule'
import type { AppState, Employee, Settings, Status } from '../domain/types'

export const STORAGE_KEY = 'autolima:v5'

type KV = Pick<Storage, 'getItem' | 'setItem'>

export function loadState(storage: KV): AppState {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return raw ? normalize(JSON.parse(raw)) : defaultState()
  } catch {
    return defaultState()
  }
}

export function saveState(storage: KV, state: AppState) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function normalize(raw: Partial<AppState>): AppState {
  const d = defaultState()
  return {
    employees: Array.isArray(raw.employees) ? raw.employees.map((e) => ({ ...e, notes: e.notes ?? '', firstOff: e.firstOff ?? '' })) : d.employees,
    settings: { ...defaultSettings(), ...(raw.settings ?? {}) },
    overrides: raw.overrides ?? {},
  }
}

export type Action =
  | { type: 'employee/save'; employee: Employee }
  | { type: 'employee/remove'; id: string }
  | { type: 'settings/set'; settings: Settings }
  | { type: 'override'; empId: string; date: string; status: Status | null }
  | { type: 'state/replace'; state: AppState }
  | { type: 'state/reset' }

export function reducer(state: AppState, a: Action): AppState {
  switch (a.type) {
    case 'employee/save': {
      const exists = state.employees.some((e) => e.id === a.employee.id)
      return {
        ...state,
        employees: exists ? state.employees.map((e) => (e.id === a.employee.id ? a.employee : e)) : [...state.employees, a.employee],
      }
    }
    case 'employee/remove': {
      const overrides = Object.fromEntries(Object.entries(state.overrides).filter(([k]) => !k.startsWith(`${a.id}|`)))
      return { ...state, employees: state.employees.filter((e) => e.id !== a.id), overrides }
    }
    case 'settings/set':
      return { ...state, settings: a.settings }
    case 'override': {
      const overrides = { ...state.overrides }
      const key = overrideKey(a.empId, a.date)
      if (a.status) overrides[key] = a.status
      else delete overrides[key]
      return { ...state, overrides }
    }
    case 'state/replace':
      return normalize(a.state)
    case 'state/reset':
      return defaultState()
  }
}
