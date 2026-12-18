import { describe, expect, it } from 'vitest'
import { defaultState } from '../src/domain/defaults'
import { buildReport } from '../src/reports/build'
import { makePdf, makeWorkbook } from '../src/reports/export'

const f = { empId: '', role: '', month: '2026-12', date: '2026-12-18' }
const state = defaultState()

describe('exportação', () => {
  it.each(['quadro', 'folgas', 'individual', 'diaria', 'resumo'] as const)('PDF de "%s" sai em paisagem (A4)', async (id) => {
    const doc = await makePdf(buildReport(id, state, f))
    const size = doc.internal.pageSize
    expect(size.getWidth()).toBeGreaterThan(size.getHeight())
    expect(Math.round(size.getWidth())).toBe(297)
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1500)
  })

  it('escala mensal de todos cabe em uma página; individual tem uma página por pessoa', async () => {
    const quadro = await makePdf(buildReport('quadro', state, f))
    expect(quadro.getNumberOfPages()).toBe(1)
    const ind = await makePdf(buildReport('individual', state, f))
    expect(ind.getNumberOfPages()).toBe(9)
    const uma = await makePdf(buildReport('individual', state, { ...f, empId: 'eq-5' }))
    expect(uma.getNumberOfPages()).toBe(1)
  })

  it('Excel: uma aba por pessoa na escala individual e cabeçalho do quadro', async () => {
    const wb = await makeWorkbook(buildReport('individual', state, f))
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Alisson (Mecânico)', 'Douglas (Mecânico)', 'Gleybson (Mecânico)', 'Genildo (Mecânico)', 'João (Mecânico)', 'Marcos Vinicius (Alinhador)', 'Armando (Atendente)', 'Geraldo (Atendente)', 'Thiago (Atendente)'].map((n) => n.split(' — ')[0]))
    const q = await makeWorkbook(buildReport('quadro', state, f))
    const ws = q.worksheets[0]
    expect(ws.getRow(1).getCell(1).value).toContain('Escala mensal de todos')
  })
})
