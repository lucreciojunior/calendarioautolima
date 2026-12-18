import { COLORS, type Report, type Section } from './build'

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  URL.revokeObjectURL(url)
}

const sheetName = (s: string, used: Set<string>) => {
  let n = s.replace(/[\\/?*[\]:]/g, '').slice(0, 28) || 'Planilha'
  let k = 2
  while (used.has(n.toLowerCase())) n = `${n.slice(0, 25)} ${k++}`
  used.add(n.toLowerCase())
  return n
}

const empty = (r: Report): Section => ({ title: r.title, head: [], body: [] })

/** Monta o arquivo Excel (uma aba por seção). */
export async function makeWorkbook(r: Report) {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  const used = new Set<string>()
  const many = r.sections.length > 1
  for (const sec of r.sections.length ? r.sections : [empty(r)]) {
    const ws = wb.addWorksheet(sheetName(many ? sec.title.split(' — ')[0] : 'Escala', used), {
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    })
    ws.addRow([sec.title]).font = { bold: true, size: 14 }
    if (sec.note) ws.addRow([sec.note]).font = { italic: true, color: { argb: 'FF666666' } }
    ws.addRow([])
    const h = ws.addRow(sec.head)
    h.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    h.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    h.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${COLORS.head}` } }))
    sec.body.forEach((row, ri) => {
      const x = ws.addRow(row)
      x.eachCell((c, ci) => {
        const fill = sec.fills?.[ri]?.[ci - 1]
        c.alignment = { horizontal: ci === 1 ? 'left' : 'center', vertical: 'middle' }
        c.border = { top: { style: 'thin', color: { argb: 'FFDDDDDD' } }, bottom: { style: 'thin', color: { argb: 'FFDDDDDD' } }, left: { style: 'thin', color: { argb: 'FFDDDDDD' } }, right: { style: 'thin', color: { argb: 'FFDDDDDD' } } }
        if (fill) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${fill}` } }
      })
    })
    const matrix = sec.head.length > 12
    ws.columns.forEach((c, i) => {
      const max = Math.max(...sec.body.map((row) => (row[i] ?? '').length), 4)
      c.width = matrix && i > 0 && !(i === sec.head.length - 1 && sec.head[i] === 'Folgas') ? 6.5 : Math.min(70, Math.max(max, (sec.head[i] ?? '').length) + 3)
    })
  }
  return wb
}

export async function exportExcel(r: Report, file: string) {
  const wb = await makeWorkbook(r)
  const buf = await wb.xlsx.writeBuffer()
  download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${file}.xlsx`)
}

const rgb = (hex: string): [number, number, number] => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

/** Monta o PDF sempre em paisagem (A4), uma página (ou mais) por seção. */
export async function makePdf(r: Report) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4' })
  const sections = r.sections.length ? r.sections : [empty(r)]
  sections.forEach((sec, idx) => {
    if (idx > 0) doc.addPage()
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(17)
    doc.setTextColor(214, 40, 40)
    doc.text(sec.title, 10, 14)
    let y = 20
    if (sec.note) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.setTextColor(90, 90, 90)
      const lines = doc.splitTextToSize(sec.note, 277) as string[]
      doc.text(lines, 10, y)
      y += lines.length * 5 + 2
    }
    const matrix = sec.head.length > 12
    const big = !matrix && sec.head.length <= 4 // tabela larga e simples: letra grande
    autoTable(doc, {
      head: [sec.head],
      body: sec.body,
      startY: y,
      margin: { left: 10, right: 10, top: 10, bottom: 10 },
      theme: 'grid',
      styles: {
        fontSize: matrix ? 8 : big ? 13 : 10,
        cellPadding: matrix ? { top: 3.2, bottom: 3.2, left: 0.8, right: 0.8 } : big ? 3.5 : 2.2,
        halign: 'center',
        valign: 'middle',
        lineColor: [200, 200, 200],
        textColor: 30,
      },
      headStyles: { fillColor: rgb(COLORS.head), textColor: 255, fontSize: matrix ? 8 : big ? 12 : 10 },
      alternateRowStyles: { fillColor: matrix ? undefined : [255, 250, 235] },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: matrix ? 34 : undefined }, ...(big ? { 2: { halign: 'left' } } : {}) },
      didParseCell: (d) => {
        if (d.section !== 'body') return
        const fill = sec.fills?.[d.row.index]?.[d.column.index]
        if (fill) d.cell.styles.fillColor = rgb(fill)
        if (fill === COLORS.off) d.cell.styles.textColor = [150, 20, 20]
      },
    })
  })
  return doc
}

export async function exportPdf(r: Report, file: string) {
  const doc = await makePdf(r)
  doc.save(`${file}.pdf`)
}
