import { describe, expect, it } from 'vitest'
import { defaultState } from '../src/domain/defaults'
import { buildReport } from '../src/reports/build'

const f = { empId: '', role: '', month: '2026-12', date: '2026-12-18' }
const state = defaultState()

describe('relatórios', () => {
  it('quadro do mês: uma linha por pessoa, uma coluna por dia, antes do início em branco, domingo F', () => {
    const s = buildReport('quadro', state, f).sections[0]
    expect(s.body).toHaveLength(9)
    expect(s.head).toHaveLength(1 + 31 + 1)
    const joao = s.body.find((r) => r[0] === 'João')!
    expect(joao[1]).toBe('') // 01/12: antes do início
    expect(joao[15]).toBe('') // 15/12
    expect(joao[16]).toBe('F') // 16/12: folga do João
    expect(joao[17]).toBe('T') // 17/12
    expect(joao[20]).toBe('F') // 20/12 domingo
    expect(joao[32]).toBe('2') // folgas seg–sáb em dezembro: 16 e 24
  })

  it('escala do dia lista quem folga em 18/12', () => {
    const s = buildReport('diaria', state, f).sections[0]
    const folga = s.body.filter((r) => r[2] === 'Folga').map((r) => r[0])
    expect(folga).toEqual(['Genildo', 'Marcos Vinicius', 'Thiago'])
  })

  it('folgas de cada um: datas de folga com dia da semana, só seg–sáb', () => {
    const r = buildReport('folgas', state, f).sections[0]
    expect(r.head).toEqual(['Funcionário', 'Função', 'Dias de folga no mês (segunda a sábado)', 'Nº de folgas'])
    expect(r.body).toHaveLength(9)
    const joao = r.body.find((x) => x[0] === 'João')!
    expect(joao[2]).toBe('qua 16/12   •   ter 29/12')
    expect(joao[3]).toBe('2')
    const alisson = r.body.find((x) => x[0] === 'Alisson')!
    expect(alisson[2]).toBe('ter 22/12   •   seg 28/12')
    expect(buildReport('folgas', state, { ...f, empId: 'eq-1' }).sections[0].body).toHaveLength(1)
  })

  it('individual: uma página por pessoa com o mês inteiro em uma linha', () => {
    expect(buildReport('individual', state, f).sections).toHaveLength(9)
    const one = buildReport('individual', state, { ...f, empId: 'eq-5' })
    expect(one.sections).toHaveLength(1)
    const sec = one.sections[0]
    expect(sec.title).toContain('João')
    expect(sec.head).toHaveLength(32) // 'Dia' + 31 dias
    expect(sec.body).toHaveLength(1)
    const row = sec.body[0]
    expect(row[1]).toBe('') // 01/12: antes do início
    expect(row[16]).toBe('FOLGA') // 16/12
    expect(row[17]).toBe('08–18') // 17/12
    expect(row[20]).toBe('DOM') // 20/12
    expect(row[19]).toBe('08–14') // sábado 19/12
    expect(sec.note).toContain('qua 16/12')
  })

  it('resumo mostra os dias de folga e filtra por função', () => {
    const r = buildReport('resumo', state, { ...f, role: 'Atendente' }).sections[0]
    expect(r.body.map((x) => x[0])).toEqual(['Armando', 'Geraldo', 'Thiago'])
    const armando = r.body[0]
    expect(armando[2]).toBe('16, 28, 31')
    expect(armando[3]).toBe('3')
  })
})
