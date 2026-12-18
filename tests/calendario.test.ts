import { describe, expect, it } from 'vitest'
// @ts-ignore gerador em JS
import { buildCalendario, EQUIPE_PADRAO } from '../planilha/gerar-calendario.mjs'
import { addDays, daysOfMonth, parseISO } from '../src/domain/dates'
import { defaultState } from '../src/domain/defaults'
import { makeSchedule } from '../src/domain/schedule'
import { letter, loadSheet as loadSheetOf, serial } from './helpers/sheet'

const load = () => loadSheetOf(buildCalendario())
type Sheet = ReturnType<typeof load>
const CAL = 'CALENDÁRIO'
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const NOMES: string[] = EQUIPE_PADRAO.map((e: any[]) => e[0])
const FUNCAO: Record<string, string> = Object.fromEntries(EQUIPE_PADRAO.map((e: any[]) => [e[0], e[1]]))
const START = '2026-12-16' // quarta-feira

const select = (s: Sheet, month: string) => {
  s.set(CAL, 4, 3, Number(month.slice(0, 4)))
  s.set(CAL, 4, 5, MESES[Number(month.slice(5)) - 1])
}
/** célula do calendário (cabeçalho, conteúdo) do dia */
function cellOf(date: string) {
  const first = parseISO(`${date.slice(0, 7)}-01`)
  const offset = (first.getDay() + 6) % 7
  const n = Number(date.slice(8))
  const w = Math.floor((n - 1 + offset) / 7)
  const col = letter(2 + ((n - 1 + offset) % 7))
  return { head: `${col}${8 + 2 * w}`, body: `${col}${9 + 2 * w}` }
}
/** quem folga em cada data (lida do calendário), para os meses informados */
function offsByDate(s: Sheet, months: string[]) {
  const out: Record<string, string[]> = {}
  for (const m of months) {
    select(s, m)
    for (const d of daysOfMonth(m)) {
      const body = String(s.get(CAL, cellOf(d).body))
      out[d] = body.startsWith('FOLGA: \n') ? body.slice('FOLGA: \n'.length).split('\n') : []
    }
  }
  return out
}
const MESES_TESTE = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']

describe('escala da oficina a partir de 16/12/2026', () => {
  it('o primeiro ciclo reproduz exatamente as folgas informadas', () => {
    const s = load()
    select(s, '2026-12')
    const body = (d: string) => String(s.get(CAL, cellOf(d).body))
    expect(body('2026-12-16')).toBe('FOLGA: \nJoão\nArmando')
    expect(body('2026-12-17')).toBe('FOLGA: \nGleybson')
    expect(body('2026-12-18')).toBe('FOLGA: \nGenildo\nMarcos Vinicius\nThiago')
    expect(body('2026-12-19')).toBe('FOLGA: ninguém') // sábado: todos trabalham
    expect(body('2026-12-20')).toBe('Folga geral') // domingo
    expect(body('2026-12-21')).toBe('FOLGA: \nDouglas\nGeraldo')
    expect(body('2026-12-22')).toBe('FOLGA: \nAlisson')
    expect(String(s.get(CAL, cellOf('2026-12-16').head))).toBe('16   ·   7 trabalham')
    expect(String(s.get(CAL, cellOf('2026-12-18').head))).toBe('18   ·   6 trabalham')
  })

  it('dias antes do início ficam em branco e a data de início pode ser alterada', () => {
    const s = load()
    select(s, '2026-12')
    expect(s.get(CAL, cellOf('2026-12-15').body)).toBe('antes do início')
    expect(s.get(CAL, cellOf('2026-12-15').head)).toBe('15')
    expect(s.get(CAL, cellOf('2026-12-01').body)).toBe('antes do início')
    s.set('EQUIPE', 21, 9, serial('2026-12-21'))
    expect(s.get(CAL, cellOf('2026-12-20').body)).toBe('antes do início')
  })

  it('cada pessoa folga exatamente 1 vez por ciclo de 7 dias, por 20 ciclos', () => {
    const s = load()
    const off = offsByDate(s, MESES_TESTE)
    for (let k = 0; k < 20; k++) {
      const start = addDays(START, k * 7)
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
      for (const nome of NOMES) {
        const n = days.filter((d) => parseISO(d).getDay() !== 0 && off[d].includes(nome)).length
        expect(n, `${nome} ciclo ${k + 1}`).toBe(1)
      }
    }
  })

  it('no máximo 1 mecânico de folga por dia, sábado ninguém folga e domingo é folga geral', () => {
    const s = load()
    const off = offsByDate(s, MESES_TESTE)
    for (const [d, nomes] of Object.entries(off)) {
      if (d < START) continue
      const wd = parseISO(d).getDay()
      const mec = nomes.filter((n) => FUNCAO[n] === 'Mecânico').length
      const ate = nomes.filter((n) => FUNCAO[n] === 'Atendente').length
      expect(mec, d).toBeLessThanOrEqual(1)
      expect(ate, d).toBeLessThanOrEqual(1)
      if (wd === 6) expect(nomes, d).toEqual([])
      if (wd === 0) expect(nomes, d).toEqual([])
    }
    select(s, '2027-01')
    expect(s.get(CAL, cellOf('2027-01-03').body)).toBe('Folga geral')
  })

  it('o dia de folga de cada pessoa muda a cada ciclo e passa por todos os 5 dias úteis', () => {
    const s = load()
    const off = offsByDate(s, MESES_TESTE)
    for (const nome of NOMES) {
      const dias = new Set<number>()
      for (let k = 0; k < 5; k++) {
        const days = Array.from({ length: 7 }, (_, i) => addDays(addDays(START, k * 7), i))
        const d = days.find((x) => parseISO(x).getDay() !== 0 && off[x].includes(nome))!
        dias.add(parseISO(d).getDay())
      }
      expect(dias.size, nome).toBe(5)
    }
  })

  it('exemplos: Alisson e João seguem datas sem dias seguidos', () => {
    const s = load()
    const off = offsByDate(s, MESES_TESTE)
    const datas = (n: string) => Object.keys(off).filter((d) => d >= START && off[d].includes(n))
    expect(datas('Alisson').slice(0, 5)).toEqual(['2026-12-22', '2026-12-28', '2027-01-01', '2027-01-07', '2027-01-13'])
    expect(datas('João').slice(0, 6)).toEqual(['2026-12-16', '2026-12-29', '2027-01-04', '2027-01-08', '2027-01-14', '2027-01-20'])
  })

  it('ninguém folga em dois dias seguidos', () => {
    const s = load()
    const off = offsByDate(s, MESES_TESTE)
    for (const nome of NOMES) {
      const datas = Object.keys(off).filter((d) => d >= START && parseISO(d).getDay() !== 0 && off[d].includes(nome))
      for (const d of datas) expect(datas.includes(addDays(d, 1)), `${nome} ${d}`).toBe(false)
    }
  })

  it('pares de funções diferentes só coincidem 1 vez a cada 5 ciclos; a mesma função nunca coincide', () => {
    const s = load()
    const off = offsByDate(s, MESES_TESTE)
    const janela = Object.keys(off).filter((d) => d >= START && d < addDays(START, 35))
    for (let i = 0; i < NOMES.length; i++) {
      for (let j = i + 1; j < NOMES.length; j++) {
        const juntos = janela.filter((d) => parseISO(d).getDay() !== 0 && off[d].includes(NOMES[i]) && off[d].includes(NOMES[j])).length
        if (FUNCAO[NOMES[i]] === FUNCAO[NOMES[j]]) expect(juntos, `${NOMES[i]}+${NOMES[j]}`).toBe(0)
        else expect(juntos, `${NOMES[i]}+${NOMES[j]}`).toBeLessThanOrEqual(1)
      }
    }
  })

  it('o passo de cada função aparece na aba EQUIPE (4, 3, 2)', () => {
    const s = load()
    expect([s.get('EQUIPE', 'J15'), s.get('EQUIPE', 'J16'), s.get('EQUIPE', 'J17')]).toEqual([4, 3, 2])
    expect(s.get('EQUIPE', 'H15')).toBe('Mecânico')
    expect(s.get('EQUIPE', 'H16')).toBe('Atendente')
    expect(s.get('EQUIPE', 'H17')).toBe('Alinhador')
  })

  it('planilha e sistema web geram exatamente as mesmas folgas (dez/2026 a abr/2027)', () => {
    const s = load()
    const state = defaultState()
    const sched = makeSchedule(state)
    const off = offsByDate(s, [...MESES_TESTE.slice(0, 5)])
    for (const [d, nomes] of Object.entries(off)) {
      if (d < START || parseISO(d).getDay() === 0) continue
      const esperado = state.employees.filter((e) => sched.info(e, d).status === 'off').map((e) => e.name)
      expect(nomes, d).toEqual(esperado)
    }
  })

  it('resumo por pessoa: dias de folga, nº de folgas, dias trabalhados e horas', () => {
    const s = load()
    select(s, '2027-01')
    const row = (nome: string) => 23 + NOMES.indexOf(nome)
    expect(s.get(CAL, `B${row('João')}`)).toBe('João')
    expect(s.get(CAL, `E${row('João')}`)).toBe('4, 8, 14, 20')
    expect(s.get(CAL, `D${row('João')}`)).toBe(4)
    // janeiro/2027: 31 dias, 5 domingos => 26 dias abertos
    for (const n of NOMES) {
      const r = row(n)
      expect(Number(s.get(CAL, `D${r}`)) + Number(s.get(CAL, `F${r}`)), n).toBe(26)
      expect(s.get(CAL, `H${r}`)).toBe(42)
    }
    expect(s.get(CAL, `B${row('Thiago') + 1}`)).toBe('')
  })

  it('cobertura: nunca abaixo do mínimo e sem alertas nos meses seguintes', () => {
    const s = load()
    for (const m of MESES_TESTE) {
      select(s, m)
      for (const d of daysOfMonth(m)) {
        if (d < START || parseISO(d).getDay() === 0) continue
        expect(String(s.get(CAL, cellOf(d).head)), d).not.toContain('⚠')
      }
    }
  })

  it('com 4 mecânicos (um marcado NÃO) continua 1 mecânico por dia e as demais folgas não mudam', () => {
    const s = load()
    const antes = offsByDate(s, ['2026-12', '2027-01'])
    s.set('EQUIPE', 5, 3, 'NÃO') // Alisson
    const depois = offsByDate(s, ['2026-12', '2027-01'])
    for (const d of Object.keys(depois)) {
      expect(depois[d].includes('Alisson'), d).toBe(false)
      expect(depois[d], d).toEqual(antes[d].filter((n) => n !== 'Alisson'))
    }
    expect(s.get(CAL, 'B23')).toBe('') // Alisson sai do resumo
  })

  it('pessoa nova sem data de 1ª folga entra no rodízio (posição pela ordem da lista)', () => {
    const s = load()
    s.set('EQUIPE', 14, 1, 'Novo Atendente')
    s.set('EQUIPE', 14, 2, 'Atendente')
    s.set('EQUIPE', 14, 3, 'SIM')
    const off = offsByDate(s, ['2026-12', '2027-01'])
    for (let k = 0; k < 6; k++) {
      const days = Array.from({ length: 7 }, (_, i) => addDays(START, k * 7 + i))
      const n = days.filter((d) => parseISO(d).getDay() !== 0 && off[d].includes('Novo Atendente')).length
      expect(n, `ciclo ${k + 1}`).toBe(1)
    }
  })

  it('ajuste manual aparece no calendário e falta de cobertura gera ⚠', () => {
    const s = load()
    select(s, '2026-12')
    // 29/12 (terça): só o João folga entre os mecânicos. Mais um mecânico de folga deixa 3 < mínimo 4.
    expect(String(s.get(CAL, cellOf('2026-12-29').head))).not.toContain('⚠')
    s.set('AJUSTES', 2, 1, serial('2026-12-29'))
    s.set('AJUSTES', 2, 2, 'Douglas')
    s.set('AJUSTES', 2, 3, 'F')
    expect(String(s.get(CAL, cellOf('2026-12-29').body))).toContain('Douglas')
    expect(String(s.get(CAL, cellOf('2026-12-29').head))).toContain('⚠')
    // domingo continua folga geral mesmo se alguém tentar escalar
    s.set('AJUSTES', 3, 1, serial('2026-12-27'))
    s.set('AJUSTES', 3, 2, 'João')
    s.set('AJUSTES', 3, 3, 'T')
    expect(s.get(CAL, cellOf('2026-12-27').body)).toBe('Folga geral')
  })

  it('seletores de ano e mês funcionam para os 12 meses', () => {
    const s = load()
    MESES.forEach((m, i) => {
      s.set(CAL, 4, 3, 2027)
      s.set(CAL, 4, 5, m)
      expect(s.get(CAL, 'B6')).toBe(serial(`2027-${String(i + 1).padStart(2, '0')}-01`))
    })
  })
})
