export type Status = 'work' | 'off'

export interface DayRule {
  open: boolean
  start: string
  end: string
  breakMin: number
}

export interface Settings {
  roles: string[]
  /** Índice 0 = domingo ... 6 = sábado */
  week: DayRule[]
  /** Mínimo de pessoas trabalhando por dia, por função (0 = sem alerta) */
  minByRole: Record<string, number>
  /** Primeiro dia da escala (YYYY-MM-DD). A escala gira em ciclos de 7 dias a partir dele. */
  startDate: string
}

export interface Employee {
  id: string
  name: string
  role: string
  active: boolean
  /** Data da 1ª folga (YYYY-MM-DD). Define o lugar da pessoa no rodízio. */
  firstOff: string
  notes: string
}

export interface AppState {
  employees: Employee[]
  settings: Settings
  /** Ajustes manuais por dia. Chave `${empId}|${YYYY-MM-DD}` */
  overrides: Record<string, Status>
}

export interface DayInfo {
  date: string
  weekday: number
  status: Status
  manual: boolean
  /** Dia anterior ao início da escala */
  pre: boolean
  start: string
  end: string
  breakMin: number
  scheduledMin: number
}
