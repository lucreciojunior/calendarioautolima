import { WEEKDAYS, WEEKDAYS_SHORT, daysOfMonth, fmtMin, formatBR, monthLabel, parseISO } from '../domain/dates'
import { makeSchedule } from '../domain/schedule'
import type { AppState } from '../domain/types'

export type ReportId = 'quadro' | 'folgas' | 'individual' | 'diaria' | 'resumo'

export const REPORTS: { id: ReportId; label: string; hint: string }[] = [
  { id: 'quadro', label: 'Escala mensal de todos', hint: 'Todos no mesmo quadro, com cores. Ideal para o quadro de avisos.' },
  { id: 'folgas', label: 'Folgas de cada um', hint: 'As datas de folga de cada pessoa no mês, em letra grande.' },
  { id: 'individual', label: 'Escala individual', hint: 'Uma página por pessoa, com o mês inteiro em uma linha. Para enviar a cada um.' },
  { id: 'diaria', label: 'Escala do dia', hint: 'Quem trabalha em uma data.' },
  { id: 'resumo', label: 'Resumo do mês', hint: 'Dias de folga, dias trabalhados e horas de cada pessoa.' },
]

export interface Filters {
  empId: string
  role: string
  month: string
  date: string
}

export const COLORS = { work: 'D6F2DC', off: 'FAD4D4', sun: 'E3E3E8', sat: 'D6E6FA', pre: 'F2F2F2', head: 'D62828' }

export interface Section {
  title: string
  /** Linha de apoio abaixo do título (legenda, resumo de folgas...) */
  note?: string
  head: string[]
  body: string[][]
  /** Cor de fundo (hex sem #) por célula, mesma forma do body */
  fills?: (string | undefined)[][]
}
export interface Report {
  title: string
  sections: Section[]
}

/** "qua 16/12" */
const shortDate = (d: string) => `${WEEKDAYS_SHORT[parseISO(d).getDay()].toLowerCase()} ${formatBR(d).slice(0, 5)}`
/** "08:00" -> "08", "08:30" -> "08:30" */
const hh = (t: string) => (t.endsWith(':00') ? t.slice(0, 2) : t)

export function buildReport(id: ReportId, state: AppState, f: Filters): Report {
  const sched = makeSchedule(state)
  const emps = state.employees.filter((e) => e.active && (!f.empId || e.id === f.empId) && (!f.role || e.role === f.role))
  const label = REPORTS.find((r) => r.id === id)!.label
  const month = id === 'diaria' ? f.date.slice(0, 7) : f.month
  const title = `${label} — ${id === 'diaria' ? formatBR(f.date) : monthLabel(month)}`
  const dates = daysOfMonth(month)
  const status = (i: { pre: boolean; status: string }) => (i.pre ? 'Antes do início' : i.status === 'work' ? 'Trabalhando' : 'Folga')
  const hours = (i: { status: string; start: string; end: string; breakMin: number }) =>
    i.status === 'work' ? [i.start, i.end, i.breakMin ? `${i.breakMin} min` : 'Sem intervalo'] : ['', '', '']
  const fill = (i: { pre: boolean; status: string; weekday: number }) =>
    i.pre ? COLORS.pre : i.weekday === 0 ? COLORS.sun : i.status === 'work' ? (i.weekday === 6 ? COLORS.sat : COLORS.work) : COLORS.off
  /** datas de folga (seg–sáb) de uma pessoa no mês */
  const offDates = (e: (typeof emps)[number]) =>
    dates.filter((d) => {
      const i = sched.info(e, d)
      return !i.pre && i.status === 'off' && i.weekday !== 0
    })

  switch (id) {
    case 'quadro': {
      const head = ['Funcionário', ...dates.map((d) => `${Number(d.slice(8))}\n${WEEKDAYS_SHORT[parseISO(d).getDay()].slice(0, 3)}`), 'Folgas']
      const body: string[][] = []
      const fills: (string | undefined)[][] = []
      for (const e of emps) {
        const row = [e.name]
        const fr: (string | undefined)[] = [undefined]
        for (const d of dates) {
          const i = sched.info(e, d)
          row.push(i.pre ? '' : i.status === 'work' ? 'T' : 'F')
          fr.push(fill(i))
        }
        row.push(String(offDates(e).length))
        fr.push(undefined)
        body.push(row)
        fills.push(fr)
      }
      return {
        title: `${title}  (T = trabalha · F = folga · domingo = folga geral)`,
        sections: [{ title, note: 'T = trabalha   ·   F = folga   ·   azul = sábado (todos trabalham)   ·   cinza = domingo (folga geral)', head, body, fills }],
      }
    }
    case 'folgas': {
      const body = emps.map((e) => {
        const offs = offDates(e)
        return [e.name, e.role, offs.length ? offs.map(shortDate).join('   •   ') : '—', String(offs.length)]
      })
      return {
        title,
        sections: [
          {
            title,
            note: 'Domingo é folga para todos e no sábado todos trabalham.',
            head: ['Funcionário', 'Função', 'Dias de folga no mês (segunda a sábado)', 'Nº de folgas'],
            body,
          },
        ],
      }
    }
    case 'individual':
      return {
        title,
        sections: emps.map((e) => {
          let total = 0
          const row: string[] = ['Horário']
          const fr: (string | undefined)[] = [undefined]
          for (const d of dates) {
            const i = sched.info(e, d)
            total += i.scheduledMin
            row.push(i.pre ? '' : i.weekday === 0 ? 'DOM' : i.status === 'work' ? `${hh(i.start)}–${hh(i.end)}` : 'FOLGA')
            fr.push(fill(i))
          }
          const offs = offDates(e)
          return {
            title: `${e.name} (${e.role}) — ${monthLabel(month)}`,
            note: `Folgas: ${offs.length ? offs.map(shortDate).join('  •  ') : 'nenhuma no período'}   |   Domingo: folga geral   |   Horas previstas no mês: ${fmtMin(total)}`,
            head: ['Dia', ...dates.map((d) => `${Number(d.slice(8))}\n${WEEKDAYS_SHORT[parseISO(d).getDay()].slice(0, 3)}`)],
            body: [row],
            fills: [fr],
          }
        }),
      }
    case 'diaria': {
      const fills: (string | undefined)[][] = []
      const body = emps.map((e) => {
        const i = sched.info(e, f.date)
        fills.push(Array(6).fill(fill(i)))
        return [e.name, e.role, status(i), ...hours(i)]
      })
      return { title, sections: [{ title, head: ['Funcionário', 'Função', 'Status', 'Entrada', 'Saída', 'Intervalo'], body, fills }] }
    }
    case 'resumo': {
      const body = emps.map((e) => {
        let work = 0
        let min = 0
        for (const d of dates) {
          const i = sched.info(e, d)
          if (i.pre || i.status !== 'work') continue
          work++
          min += i.scheduledMin
        }
        const offs = offDates(e).map((d) => Number(d.slice(8)))
        return [e.name, e.role, offs.join(', ') || '—', String(offs.length), String(work), fmtMin(min)]
      })
      return {
        title,
        sections: [{ title, head: ['Funcionário', 'Função', 'Dias de folga (seg–sáb)', 'Nº de folgas', 'Dias trabalhados', 'Horas no mês'], body }],
      }
    }
  }
}

export const weekdayName = (d: string) => WEEKDAYS[parseISO(d).getDay()]
