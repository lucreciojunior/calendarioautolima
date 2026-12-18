import { addDays, diffDays, mod, parseISO, toMin, weekStart } from './dates'
import type { AppState, DayInfo, Employee, Settings } from './types'

export const overrideKey = (empId: string, date: string) => `${empId}|${date}`

/** Dias úteis (seg–sex) abertos podem receber a folga semanal. */
const isCandidate = (weekday: number, settings: Settings) => weekday >= 1 && weekday <= 5 && settings.week[weekday].open

/**
 * A escala gira por SEMANA DO CALENDÁRIO (segunda a sábado). Em cada semana, os dias úteis abertos
 * ganham posições 0, 1, 2… (segunda = 0 se estiver aberta).
 * `slots[wd]` = posição do dia da semana `wd` (0 = domingo … 6 = sábado), ou null se não pode ter folga.
 */
export function cycleSlots(settings: Settings) {
  const slots: (number | null)[] = []
  let count = 0
  for (let wd = 0; wd < 7; wd++) slots.push(isCandidate(wd, settings) ? count++ : null)
  return { slots, count }
}

/** Número da semana (segunda a domingo) de `date`, contando a partir da semana do início da escala. */
export const weekIndex = (date: string, settings: Settings) =>
  Math.floor(diffDays(weekStart(date), weekStart(settings.startDate)) / 7)

/**
 * Passo do rodízio de cada função: quantas posições a folga anda de uma semana para a outra.
 * Funções diferentes usam passos diferentes (n-1, n-2, ..., 2), assim pessoas de funções diferentes
 * não folgam sempre juntas. Pessoas da mesma função têm o mesmo passo e nunca caem no mesmo dia.
 */
export function roleStep(role: string, settings: Settings, count = cycleSlots(settings).count): number {
  if (count <= 2) return 1
  const idx = settings.roles.indexOf(role)
  return count - 1 - mod(idx < 0 ? settings.roles.length : idx, count - 2)
}

/** O 1º dia de folga informado precisa cair num dia útil aberto. */
export function validFirstOff(date: string, settings: Settings): boolean {
  const { slots, count } = cycleSlots(settings)
  return !!date && count > 0 && slots[parseISO(date).getDay()] !== null
}

/** Quantidade de dias úteis com folga possível por ciclo. */
export const cycleSize = (settings: Settings) => cycleSlots(settings).count

/** Horas por semana de quem trabalha sábado e folga 1 dia útil. */
export function weeklyMinutes(settings: Settings): number {
  const min = (wd: number) => {
    const r = settings.week[wd]
    return r.open ? Math.max(0, toMin(r.end) - toMin(r.start) - r.breakMin) : 0
  }
  const open = [1, 2, 3, 4, 5].filter((d) => settings.week[d].open)
  const total = [1, 2, 3, 4, 5, 6].reduce((t, d) => t + min(d), 0)
  const avg = open.length ? open.reduce((t, d) => t + min(d), 0) / open.length : 0
  return Math.round(total - avg)
}

/** Pessoas ativas necessárias para cobrir o mínimo por dia e ainda dar 1 folga por dia. */
export const teamNeeded = (min: number) => (min > 0 ? min + 1 : 0)

export interface TeamIssue {
  role: string
  have: number
  need: number
}

export interface CoverageIssue {
  date: string
  role: string
  working: number
  min: number
}

type ScheduleInput = Pick<AppState, 'employees' | 'settings' | 'overrides'>

export function makeSchedule(state: ScheduleInput) {
  const { employees, settings, overrides } = state
  const { slots, count } = cycleSlots(settings)

  /**
   * Posição de cada pessoa ativa no rodízio (normalizada para a semana do início) e a semana
   * a partir da qual o rodízio vale para ela (a semana da 1ª folga). Antes disso ela trabalha.
   */
  const positions = new Map<string, number>()
  const fromWeek = new Map<string, number>()
  let rank = 0
  for (const e of employees) {
    if (!e.active || !count) continue
    const step = roleStep(e.role, settings, count)
    if (validFirstOff(e.firstOff, settings)) {
      const w = weekIndex(e.firstOff, settings)
      positions.set(e.id, mod(slots[parseISO(e.firstOff).getDay()]! - step * w, count))
      fromWeek.set(e.id, w)
    } else {
      positions.set(e.id, mod(rank, count))
      fromWeek.set(e.id, 0)
    }
    rank++
  }

  const info = (emp: Employee, date: string): DayInfo => {
    const weekday = parseISO(date).getDay()
    const rule = settings.week[weekday]
    const pre = date < settings.startDate
    let status: DayInfo['status'] = 'off'
    let manual = false
    if (!pre && rule.open) {
      const ov = overrides[overrideKey(emp.id, date)]
      if (ov) {
        status = ov
        manual = true
      } else {
        const slot = slots[weekday]
        const pos = positions.get(emp.id)
        const w = weekIndex(date, settings)
        const off =
          slot !== null && pos !== undefined && w >= (fromWeek.get(emp.id) ?? 0) &&
          mod(pos + roleStep(emp.role, settings, count) * w, count) === slot
        status = off ? 'off' : 'work'
      }
    }
    const scheduledMin = status === 'work' ? Math.max(0, toMin(rule.end) - toMin(rule.start) - rule.breakMin) : 0
    return { date, weekday, status, manual, pre, start: rule.start, end: rule.end, breakMin: rule.breakMin, scheduledMin }
  }

  const coverage = (date: string): CoverageIssue[] => {
    if (date < settings.startDate || !settings.week[parseISO(date).getDay()].open) return []
    const issues: CoverageIssue[] = []
    for (const role of settings.roles) {
      const min = settings.minByRole[role] ?? 0
      if (!min) continue
      const working = employees.filter((e) => e.active && e.role === role && info(e, date).status === 'work').length
      if (working < min) issues.push({ date, role, working, min })
    }
    return issues
  }

  /** Pessoas ativas da mesma função que ocupam a mesma posição no rodízio (folgam no mesmo dia). */
  const sharesDay = (emp: Employee) =>
    employees.filter((o) => o.id !== emp.id && o.active && o.role === emp.role && positions.get(o.id) === positions.get(emp.id))

  /** Sugere uma 1ª folga: o primeiro dia útil livre da função, a partir de `from`. */
  const suggestFirstOff = (role: string, from: string): string => {
    const base = from < settings.startDate ? settings.startDate : from
    for (let i = 0; i < 14; i++) {
      const d = addDays(base, i)
      if (!validFirstOff(d, settings)) continue
      const busy = employees.some((e) => e.active && e.role === role && info(e, d).status === 'off' && !info(e, d).manual)
      if (!busy) return d
    }
    return base
  }

  /** Próxima data de folga (seg–sáb) a partir de `from`, dentro de `limit` dias. */
  const nextOff = (emp: Employee, from: string, limit = 21): string | null => {
    for (let i = 0; i < limit; i++) {
      const d = addDays(from, i)
      const x = info(emp, d)
      if (!x.pre && x.status === 'off' && x.weekday !== 0) return d
    }
    return null
  }

  /** Funções com menos pessoas ativas do que o necessário (ex.: menos de 5 mecânicos). */
  const teamIssues = (): TeamIssue[] =>
    settings.roles
      .map((role) => ({
        role,
        have: employees.filter((e) => e.active && e.role === role).length,
        need: teamNeeded(settings.minByRole[role] ?? 0),
      }))
      .filter((t) => t.need > 0 && t.have < t.need)

  return {
    info,
    coverage,
    teamIssues,
    coverageDays: (dates: string[]) => dates.flatMap(coverage),
    position: (id: string) => positions.get(id),
    sharesDay,
    suggestFirstOff,
    nextOff,
  }
}

export type Schedule = ReturnType<typeof makeSchedule>
