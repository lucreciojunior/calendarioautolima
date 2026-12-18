// @ts-ignore sem tipos
import FormulaParser from 'fast-formula-parser'

export const serial = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000) + 25569

type Cell = any
/** Avaliador mínimo de planilha (apenas para verificar as fórmulas geradas). */
export function loadSheet(wb: any) {
  const data: Record<string, Cell[][]> = {}
  wb.eachSheet((ws: any) => {
    const rows: Cell[][] = []
    ws.eachRow({ includeEmpty: true }, (row: any, r: number) => {
      row.eachCell({ includeEmpty: true }, (cell: any, c: number) => {
        const v = cell.value
        ;(rows[r - 1] ??= [])[c - 1] = v && typeof v === 'object' && 'formula' in v ? { f: v.formula } : v
      })
    })
    data[ws.name] = rows
  })

  const memo = new Map<string, any>()
  const crit = (c: any) => (v: any) => {
    if (typeof c === 'number') return v === c
    const m = /^(<>|<=|>=|<|>|=)?(.*)$/.exec(String(c))!
    const op = m[1] ?? '='
    const rhs = m[2]
    if (op === '<>') return rhs === '' ? v !== '' && v != null : String(v ?? '') !== rhs
    const num = Number(rhs)
    if (!Number.isNaN(num) && rhs !== '') {
      if (typeof v !== 'number') return false
      return { '=': v === num, '<': v < num, '>': v > num, '<=': v <= num, '>=': v >= num }[op as '=']
    }
    return String(v ?? '') === rhs
  }
  const unwrap = (a: any) => (a && typeof a === 'object' && !Array.isArray(a) && 'value' in a ? a.value : a)
  const wrap = (fns: Record<string, (...a: any[]) => any>) =>
    Object.fromEntries(Object.entries(fns).map(([k, f]) => [k, (...args: any[]) => f(...args.map(unwrap))]))
  const flat = (a: any) => (Array.isArray(a) ? a.flat() : [a])
  const makeParser = (): any => new FormulaParser({
    onCell: ({ sheet, row, col }: any) => value(sheet, row - 1, col - 1),
    onRange: (ref: any) => {
      const out: any[][] = []
      for (let r = ref.from.row; r <= ref.to.row; r++) {
        const line: any[] = []
        for (let c = ref.from.col; c <= ref.to.col; c++) line.push(value(ref.sheet, r - 1, c - 1))
        out.push(line)
      }
      return out
    },
    functions: wrap({
      XCOUNTIFS: (...a: any[]) => {
        const pairs: [any[], (v: any) => boolean][] = []
        for (let i = 0; i < a.length; i += 2) pairs.push([flat(a[i]), crit(a[i + 1])])
        return pairs[0][0].filter((_, k) => pairs.every(([arr, f]) => f(arr[k]))).length
      },
      XSUMIF: (rng: any, c: any, sum: any) => {
        const f = crit(c)
        const a = flat(rng)
        return flat(sum).reduce((t: number, v: any, k: number) => t + (f(a[k]) && typeof v === 'number' ? v : 0), 0)
      },
      XSUMIFS: (sum: any, ...a: any[]) => {
        const pairs: [any[], (v: any) => boolean][] = []
        for (let i = 0; i < a.length; i += 2) pairs.push([flat(a[i]), crit(a[i + 1])])
        return flat(sum).reduce((t: number, v: any, k: number) => t + (pairs.every(([arr, f]) => f(arr[k])) && typeof v === 'number' ? v : 0), 0)
      },
      XTEXTJOIN: (d: string, ignore: boolean, ...r: any[]) => r.flatMap(flat).filter((v: any) => !(ignore && (v === '' || v == null))).join(d),
      XCOUNTIF: (rng: any, c: any) => flat(rng).filter(crit(c)).length,
      IDX: (arr: any, r: number, c?: number) => {
        const a = Array.isArray(arr) ? arr : [[arr]]
        if (typeof r !== 'number') return FormulaParser.FormulaError.REF
        if (c === undefined && a.length === 1 && a[0].length > 1) return a[0][r - 1] // faixa de uma linha: posição = coluna
        c = c ?? 1
        if (r === 0) return a.map((row: any[]) => row[c - 1]) // coluna inteira
        if (!(r >= 1 && r <= a.length)) return FormulaParser.FormulaError.REF
        return a[r - 1][c - 1]
      },
      CHOOSE: (i: number, ...opts: any[]) => opts[i - 1],
      MATCH: (v: any, arr: any) => {
        const k = flat(arr).findIndex((x) => x === v)
        return k < 0 ? FormulaParser.FormulaError.NA : k + 1
      },
      UPPER: (s: any) => String(s ?? '').toUpperCase(),
      MAX: (...a: any[]) => Math.max(...a.flatMap(flat).filter((x) => typeof x === 'number')),
    }),
  })
  function value(sheet: string, r: number, c: number): any {
    const key = `${sheet}!${r},${c}`
    if (memo.has(key)) return memo.get(key)
    let v = data[sheet]?.[r]?.[c]
    if (v && typeof v === 'object' && 'f' in v) {
      let res: any
      try {
        res = makeParser().parse(v.f.replace(/\bINDEX\(/g, 'IDX(').replace(/\b(COUNTIFS|COUNTIF|SUMIFS|SUMIF)\(/g, 'X$1(').replace(/_xlfn\.TEXTJOIN\(/g, 'XTEXTJOIN('), { sheet, row: r + 1, col: c + 1 })
      } catch (e: any) {
        throw new Error(`${sheet}!R${r + 1}C${c + 1} =${v.f}\n${e?.details ?? e?.message ?? e}`)
      }
      v = res instanceof Error || (res && res.error) ? '#ERR' : res
    } else if (v instanceof Date) v = serial(v.toISOString().slice(0, 10))
    v = v ?? ''
    memo.set(key, v)
    return v
  }
  return {
    get: (sheet: string, ref: string) => {
      const m = /^([A-Z]+)(\d+)$/.exec(ref)!
      const c = [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1
      return value(sheet, +m[2] - 1, c)
    },
    set: (sheet: string, row1: number, col1: number, v: any) => {
      ;((data[sheet] ??= [])[row1 - 1] ??= [])[col1 - 1] = v
      memo.clear()
    },
    value,
  }
}


export const letter = (n: number) => {
  let s = ''
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}
