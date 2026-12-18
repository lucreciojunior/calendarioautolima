import type { AppState, Employee, Settings } from './types'

export const defaultSettings = (): Settings => ({
  roles: ['Mecânico', 'Atendente', 'Alinhador'],
  week: [
    { open: false, start: '08:00', end: '18:00', breakMin: 0 }, // domingo
    { open: true, start: '08:00', end: '18:00', breakMin: 60 },
    { open: true, start: '08:00', end: '18:00', breakMin: 60 },
    { open: true, start: '08:00', end: '18:00', breakMin: 60 },
    { open: true, start: '08:00', end: '18:00', breakMin: 60 },
    { open: true, start: '08:00', end: '18:00', breakMin: 60 },
    { open: true, start: '08:00', end: '14:00', breakMin: 0 }, // sábado
  ],
  minByRole: { Mecânico: 4, Atendente: 2, Alinhador: 0 },
  startDate: '2026-12-16',
})

/**
 * Nome, função e 1ª folga no rodízio semanal (semana de 21/12/2026).
 * A semana de 16 a 19/12 foi a transição e está registrada nos ajustes (FIRST_WEEK).
 */
const team: [string, string, string][] = [
  ['Alisson', 'Mecânico', '2026-12-22'],
  ['Douglas', 'Mecânico', '2026-12-21'],
  ['Gleybson', 'Mecânico', '2026-12-25'],
  ['Genildo', 'Mecânico', '2026-12-23'],
  ['João', 'Mecânico', '2026-12-24'],
  ['Marcos Vinicius', 'Alinhador', '2026-12-23'],
  ['Armando', 'Atendente', '2026-12-25'],
  ['Geraldo', 'Atendente', '2026-12-21'],
  ['Thiago', 'Atendente', '2026-12-22'],
]

/** Folgas da semana de transição (16 a 18/12), como ajustes manuais. */
export const FIRST_WEEK: [string, string][] = [
  ['João', '2026-12-16'],
  ['Armando', '2026-12-16'],
  ['Gleybson', '2026-12-17'],
  ['Genildo', '2026-12-18'],
  ['Marcos Vinicius', '2026-12-18'],
  ['Thiago', '2026-12-18'],
]

export const defaultEmployees = (): Employee[] =>
  team.map(([name, role, firstOff], i) => ({ id: `eq-${i + 1}`, name, role, active: true, firstOff, notes: '' }))

export const defaultState = (): AppState => {
  const employees = defaultEmployees()
  const id = (name: string) => employees.find((e) => e.name === name)!.id
  return {
    employees,
    settings: defaultSettings(),
    overrides: Object.fromEntries(FIRST_WEEK.map(([name, date]) => [`${id(name)}|${date}`, 'off' as const])),
  }
}
