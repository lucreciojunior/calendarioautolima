import { describe, expect, it } from 'vitest'
import { addDays, daysOfMonth, parseISO } from '../src/domain/dates'
import { defaultState } from '../src/domain/defaults'
import { cycleSize, makeSchedule, validFirstOff, weeklyMinutes } from '../src/domain/schedule'
import { STORAGE_KEY, loadState, reducer, saveState } from '../src/state/store'
import type { AppState, Employee } from '../src/domain/types'

const START = '2026-12-16' // quarta-feira
const state0 = defaultState()
const names = (s: AppState, date: string, sched = makeSchedule(s)) =>
  s.employees.filter((e) => sched.info(e, date).status === 'off').map((e) => e.name)
const rangeDays = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i))
const role = (s: AppState, nome: string) => s.employees.find((e) => e.name === nome)!.role

function memStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe('equipe e primeiro ciclo (a partir de 16/12/2026)', () => {
  it('a equipe inicial tem 5 mecânicos, 1 alinhador e 3 atendentes', () => {
    const count = (r: string) => state0.employees.filter((e) => e.role === r).length
    expect([count('Mecânico'), count('Alinhador'), count('Atendente')]).toEqual([5, 1, 3])
  })

  it('o primeiro ciclo reproduz exatamente as folgas informadas', () => {
    const sched = makeSchedule(state0)
    expect(names(state0, '2026-12-16', sched)).toEqual(['João', 'Armando'])
    expect(names(state0, '2026-12-17', sched)).toEqual(['Gleybson'])
    expect(names(state0, '2026-12-18', sched)).toEqual(['Genildo', 'Marcos Vinicius', 'Thiago'])
    expect(names(state0, '2026-12-19', sched)).toEqual([]) // sábado: todos trabalham
    expect(names(state0, '2026-12-20', sched)).toHaveLength(9) // domingo: todos folgam
    expect(names(state0, '2026-12-21', sched)).toEqual(['Douglas', 'Geraldo'])
    expect(names(state0, '2026-12-22', sched)).toEqual(['Alisson'])
  })

  it('dias antes do início não fazem parte da escala', () => {
    const sched = makeSchedule(state0)
    const info = sched.info(state0.employees[0], '2026-12-15')
    expect(info.pre).toBe(true)
    expect(info.scheduledMin).toBe(0)
    expect(sched.coverage('2026-12-15')).toEqual([])
  })
})

describe('regras do rodízio (20 ciclos)', () => {
  const sched = makeSchedule(state0)

  it('cada pessoa folga exatamente 1 dia útil em cada ciclo de 7 dias', () => {
    for (let k = 0; k < 20; k++) {
      const days = rangeDays(addDays(START, k * 7), 7)
      for (const e of state0.employees) {
        const offs = days.filter((d) => parseISO(d).getDay() !== 0 && sched.info(e, d).status === 'off')
        expect(offs, `${e.name} ciclo ${k + 1}`).toHaveLength(1)
      }
    }
  })

  it('no máximo 1 mecânico (e 1 atendente) de folga por dia, sábado sem folga e domingo fechado', () => {
    for (const d of rangeDays(START, 140)) {
      const off = names(state0, d, sched)
      const wd = parseISO(d).getDay()
      expect(off.filter((n) => role(state0, n) === 'Mecânico').length, d).toBeLessThanOrEqual(wd === 0 ? 5 : 1)
      expect(off.filter((n) => role(state0, n) === 'Atendente').length, d).toBeLessThanOrEqual(wd === 0 ? 3 : 1)
      if (wd === 6) expect(off, d).toEqual([])
      if (wd === 0) expect(off, d).toHaveLength(9)
    }
  })

  it('o dia de folga muda a cada ciclo e passa pelos 5 dias úteis', () => {
    for (const e of state0.employees) {
      const dias = new Set<number>()
      for (let k = 0; k < 5; k++) {
        const d = rangeDays(addDays(START, k * 7), 7).find((x) => parseISO(x).getDay() !== 0 && sched.info(e, x).status === 'off')!
        dias.add(parseISO(d).getDay())
      }
      expect(dias.size, e.name).toBe(5)
    }
  })

  const offDates = (nome: string, n = 140) => {
    const e = state0.employees.find((x) => x.name === nome)!
    return rangeDays(START, n).filter((d) => parseISO(d).getDay() !== 0 && sched.info(e, d).status === 'off')
  }

  it('exemplos: Alisson e João seguem datas sem dias seguidos', () => {
    expect(offDates('Alisson').slice(0, 5)).toEqual(['2026-12-22', '2026-12-28', '2027-01-01', '2027-01-07', '2027-01-13'])
    expect(offDates('João').slice(0, 6)).toEqual(['2026-12-16', '2026-12-29', '2027-01-04', '2027-01-08', '2027-01-14', '2027-01-20'])
  })

  it('ninguém folga em dois dias seguidos (20 ciclos)', () => {
    for (const e of state0.employees) {
      const datas = offDates(e.name)
      for (const d of datas) expect(datas.includes(addDays(d, 1)), `${e.name} ${d}`).toBe(false)
    }
  })

  it('as mesmas pessoas não folgam sempre juntas: cada par só coincide 1 vez a cada 5 ciclos', () => {
    const { employees } = state0
    for (let i = 0; i < employees.length; i++) {
      for (let j = i + 1; j < employees.length; j++) {
        const a = offDates(employees[i].name, 35)
        const b = new Set(offDates(employees[j].name, 35))
        const juntos = a.filter((d) => b.has(d)).length
        if (employees[i].role === employees[j].role) expect(juntos, `${employees[i].name}+${employees[j].name}`).toBe(0)
        else expect(juntos, `${employees[i].name}+${employees[j].name}`).toBeLessThanOrEqual(1)
      }
    }
    // João e Armando: juntos no 1º ciclo, mas não repetem nos ciclos seguintes até o 6º
    const joao = offDates('João')
    const armando = new Set(offDates('Armando'))
    const juntos = joao.filter((d) => armando.has(d))
    expect(juntos.slice(0, 2)).toEqual(['2026-12-16', '2027-01-20'])
  })

  it('a cobertura mínima é respeitada em todos os dias (sem alertas)', () => {
    expect(sched.coverageDays(rangeDays(START, 140))).toEqual([])
  })

  it('horas: 9h em dia útil (08–18 com 1h de almoço), 6h no sábado e 42h por semana', () => {
    const e = state0.employees[0]
    const seg = sched.info(e, '2026-12-23') // quarta; Alisson folga, então use quem trabalha
    const quem = state0.employees.find((x) => sched.info(x, '2026-12-23').status === 'work')!
    expect(sched.info(quem, '2026-12-23').scheduledMin).toBe(540)
    expect(sched.info(e, '2026-12-26').scheduledMin).toBe(360)
    expect(seg.weekday).toBe(3)
    expect(weeklyMinutes(state0.settings)).toBe(42 * 60)
    // somando 7 dias de um ciclo, todos têm 42h
    for (const p of state0.employees) {
      const total = rangeDays('2026-12-23', 7).reduce((t, d) => t + sched.info(p, d).scheduledMin, 0)
      expect(total, p.name).toBe(42 * 60)
    }
  })
})

describe('adaptação da equipe', () => {
  it('marcar alguém como inativo não muda a folga das outras pessoas', () => {
    const sem = reducer(state0, { type: 'employee/save', employee: { ...state0.employees[0], active: false } })
    const a = makeSchedule(state0)
    const b = makeSchedule(sem)
    for (const d of rangeDays(START, 80)) {
      const antes = names(state0, d, a).filter((n) => n !== 'Alisson')
      expect(names(sem, d, b).filter((n) => parseISO(d).getDay() !== 0), d).toEqual(antes.filter(() => parseISO(d).getDay() !== 0))
    }
    // com 4 mecânicos e mínimo 4, o sistema avisa; baixando o mínimo para 3 não há mais alertas
    expect(b.coverageDays(rangeDays(START, 80)).length).toBeGreaterThan(0)
    const min3 = makeSchedule({ ...sem, settings: { ...sem.settings, minByRole: { ...sem.settings.minByRole, Mecânico: 3 } } })
    expect(min3.coverageDays(rangeDays(START, 80))).toEqual([])
  })

  it('pessoa nova com a sugestão de 1ª folga não coincide com outra da mesma função', () => {
    const sched = makeSchedule(state0)
    const sugestao = sched.suggestFirstOff('Atendente', '2026-12-28')
    expect(validFirstOff(sugestao, state0.settings)).toBe(true)
    const novo: Employee = { id: 'novo', name: 'Novo', role: 'Atendente', active: true, firstOff: sugestao, notes: '' }
    const s2 = reducer(state0, { type: 'employee/save', employee: novo })
    const s = makeSchedule(s2)
    expect(s.sharesDay(novo)).toEqual([])
    for (let k = 0; k < 10; k++) {
      const days = rangeDays(addDays(START, k * 7), 7)
      expect(days.filter((d) => parseISO(d).getDay() !== 0 && s.info(novo, d).status === 'off')).toHaveLength(1)
    }
  })

  it('detecta duas pessoas da mesma função folgando no mesmo dia do ciclo', () => {
    const dup: Employee = { id: 'dup', name: 'Dup', role: 'Mecânico', active: true, firstOff: '2026-12-16', notes: '' } // mesmo dia do João
    const s = makeSchedule(reducer(state0, { type: 'employee/save', employee: dup }))
    expect(s.sharesDay(dup).map((e) => e.name)).toEqual(['João'])
  })

  it('1ª folga só vale em dia útil aberto', () => {
    expect(validFirstOff('2026-12-16', state0.settings)).toBe(true) // quarta
    expect(validFirstOff('2026-12-19', state0.settings)).toBe(false) // sábado
    expect(validFirstOff('2026-12-20', state0.settings)).toBe(false) // domingo
    expect(validFirstOff('', state0.settings)).toBe(false)
    expect(cycleSize(state0.settings)).toBe(5)
  })

  it('mudar a data de início desloca o ciclo e mantém 1 folga por ciclo', () => {
    const s2 = { ...state0, settings: { ...state0.settings, startDate: '2026-12-21' } } // segunda
    const sched = makeSchedule(s2)
    expect(sched.info(state0.employees[0], '2026-12-20').pre).toBe(true)
    // com início na segunda, o ciclo é a semana seg–dom
    for (const e of s2.employees) {
      const days = rangeDays('2026-12-21', 7)
      expect(days.filter((d) => parseISO(d).getDay() !== 0 && sched.info(e, d).status === 'off')).toHaveLength(1)
    }
  })
})

describe('ajustes manuais e persistência', () => {
  it('ajuste manual muda o dia, gera alerta de cobertura e domingo continua folga', () => {
    // 29/12 (terça): só o João (mecânico) folga. Mais um mecânico de folga deixa 3 < mínimo 4.
    let s = state0
    const douglas = s.employees.find((e) => e.name === 'Douglas')!
    expect(makeSchedule(s).info(douglas, '2026-12-29').status).toBe('work')
    expect(makeSchedule(s).coverage('2026-12-29')).toEqual([])
    s = reducer(s, { type: 'override', empId: douglas.id, date: '2026-12-29', status: 'off' })
    expect(makeSchedule(s).coverage('2026-12-29')).toEqual([{ date: '2026-12-29', role: 'Mecânico', working: 3, min: 4 }])
    s = reducer(s, { type: 'override', empId: douglas.id, date: '2026-12-27', status: 'work' }) // domingo
    expect(makeSchedule(s).info(douglas, '2026-12-27').status).toBe('off')
    s = reducer(s, { type: 'override', empId: douglas.id, date: '2026-12-29', status: null })
    expect(makeSchedule(s).coverage('2026-12-29')).toEqual([])
  })

  it('equipe, ajustes e configurações sobrevivem a salvar e recarregar', () => {
    let s = state0
    const novo: Employee = { id: 'n1', name: 'Novo', role: 'Mecânico', active: true, firstOff: '2026-12-23', notes: 'teste' }
    s = reducer(s, { type: 'employee/save', employee: novo })
    s = reducer(s, { type: 'override', empId: 'n1', date: '2026-12-30', status: 'off' })
    s = reducer(s, { type: 'settings/set', settings: { ...s.settings, startDate: '2026-12-14' } })
    const storage = memStorage()
    saveState(storage, s)
    const loaded = loadState(storage)
    expect(loaded.employees.find((e) => e.id === 'n1')).toMatchObject({ name: 'Novo', firstOff: '2026-12-23', notes: 'teste' })
    expect(loaded.overrides['n1|2026-12-30']).toBe('off')
    expect(loaded.settings.startDate).toBe('2026-12-14')
  })

  it('excluir um funcionário remove também os ajustes dele', () => {
    let s = reducer(state0, { type: 'override', empId: 'eq-1', date: '2026-12-30', status: 'off' })
    s = reducer(s, { type: 'employee/remove', id: 'eq-1' })
    expect(s.employees.some((e) => e.id === 'eq-1')).toBe(false)
    expect(s.overrides).toEqual({})
  })

  it('dados antigos ou incompletos são normalizados ao carregar', () => {
    const storage = memStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify({ employees: [{ id: 'x', name: 'X', role: 'Mecânico', active: true }] }))
    const loaded = loadState(storage)
    expect(loaded.employees[0]).toMatchObject({ notes: '', firstOff: '' })
    expect(loaded.settings.startDate).toBe(START)
    expect(loaded.overrides).toEqual({})
    expect(daysOfMonth('2026-12')).toHaveLength(31)
  })
})
