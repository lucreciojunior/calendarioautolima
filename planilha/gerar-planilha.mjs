// Gera a planilha de escala (Excel/Google Sheets) com fórmulas.
// Uso: npm run planilha
import ExcelJS from 'exceljs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const RED = 'FFD62828'
const YEL = 'FFFFC72C'
const F = "'Funcionários'"
const HS = "'Horas semanais'"
const SLOTS = 40 // funcionários suportados
const FIRST = 6 // primeira linha de funcionário na aba Escala
const LAST = FIRST + SLOTS - 1 // 45
const GRID_FIRST = 4 // coluna D
const DAYS = 31
const col = (n) => ExcelJS.utils?.colCache ? '' : ''
const letter = (n) => {
  let s = ''
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}
const D1 = letter(GRID_FIRST) // D
const DN = letter(GRID_FIRST + DAYS - 1) // AH
const solid = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
const cf = (argb) => ({ fill: { type: 'pattern', pattern: 'solid', bgColor: { argb } } })
const head = (cell) => {
  cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  cell.fill = solid(RED)
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
}
const input = (cell) => {
  cell.fill = solid('FFFFF3C4')
  cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } }
}

export function buildWorkbook() {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Escala da Oficina'

  // ---------- Instruções ----------
  const ins = wb.addWorksheet('Instruções', { properties: { tabColor: { argb: YEL } } })
  ins.columns = [{ width: 110 }]
  const lines = [
    ['ESCALA DA OFICINA — PLANILHA DINÂMICA', 'title'],
    ['', ''],
    ['COMO USAR', 'h'],
    ['1. Aba Config: ajuste o horário de cada dia, a cobertura mínima por função e o limite de horas semanais. Células amarelas são para você editar.', ''],
    ['2. Aba Funcionários: escreva nome, função e ATIVO = SIM/NÃO. Mantenha a lista agrupada por função (todos os mecânicos juntos, depois os balconistas).', ''],
    ['3. Aba Escala: escolha o MÊS e o ANO nas células amarelas (B2 e B3). O quadro do mês se monta sozinho, para qualquer mês de qualquer ano.', ''],
    ['4. Aba Folgas por pessoa: escolha o funcionário e o ano para ver os dias de folga dele em todos os meses.', ''],
    ['5. Aba Horas semanais: mostra o total de horas de cada pessoa em cada semana do mês escolhido.', ''],
    ['6. Aba Ajustes: para trocar um dia específico, informe a data, o funcionário e T (trabalha) ou F (folga). A Escala atualiza sozinha.', ''],
    ['', ''],
    ['COMO A FOLGA É DISTRIBUÍDA', 'h'],
    ['• Domingo é folga para todos (e qualquer dia marcado como fechado em Config).', ''],
    ['• Cada pessoa folga 1 dia útil (segunda a sexta) por semana. O dia avança 1 a cada semana, em rodízio, igual ao sistema web.', ''],
    ['• Ao incluir, remover ou desativar alguém, o rodízio se reorganiza. Para NÃO alterar meses já fechados, veja a seção abaixo.', ''],
    ['', ''],
    ['GUARDAR OS MESES FECHADOS (histórico)', 'h'],
    ['Quando o mês estiver certo: clique com o botão direito na aba Escala > Duplicar. Na cópia, selecione todo o quadro, copie e use Editar > Colar especial > Somente valores. Renomeie a aba (ex.: "Mar-2025").', ''],
    ['', ''],
    ['IMPRIMIR / ENVIAR', 'h'],
    ['Arquivo > Imprimir (paisagem, ajustar à largura) ou Arquivo > Fazer download > PDF. Para enviar a uma pessoa, use o filtro da coluna A na aba Escala.', ''],
    ['', ''],
    ['IMPORTAR NO GOOGLE SHEETS', 'h'],
    ['Drive > Novo > Upload de arquivo > escolha este .xlsx > abrir com Google Planilhas > Arquivo > Salvar como Planilhas Google.', ''],
    ['', ''],
    ['OBSERVAÇÕES', 'h'],
    ['• O rodízio considera segunda a sexta como candidatos à folga.', ''],
    ['• A planilha comporta até 40 funcionários e 4 funções.', ''],
    ['• Em "Horas semanais", semanas que começam ou terminam em outro mês somam só os dias do mês escolhido.', ''],
  ]
  lines.forEach(([t, k], i) => {
    const c = ins.getCell(i + 1, 1)
    c.value = t
    c.alignment = { wrapText: true, vertical: 'top' }
    if (k === 'title') c.font = { bold: true, size: 16, color: { argb: RED } }
    if (k === 'h') { c.font = { bold: true, color: { argb: 'FF3A2A00' } }; c.fill = solid(YEL) }
  })

  // ---------- Config ----------
  const cfg = wb.addWorksheet('Config', { properties: { tabColor: { argb: YEL } } })
  cfg.columns = [{ width: 26 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 18 }, { width: 16 }]
  cfg.getCell('A1').value = 'HORÁRIO DA OFICINA'
  cfg.getCell('A1').font = { bold: true, size: 14, color: { argb: RED } }
  ;['Dia', 'Aberto?', 'Entrada', 'Saída', 'Intervalo (min)', 'Horas do dia'].forEach((h, i) => head(cfg.getCell(2, i + 1)))
  ;['Dia', 'Aberto?', 'Entrada', 'Saída', 'Intervalo (min)', 'Horas do dia'].forEach((h, i) => (cfg.getCell(2, i + 1).value = h))
  const t = (h, m = 0) => (h * 60 + m) / 1440
  const days = [
    ['Segunda', 'SIM', t(8), t(18), 60],
    ['Terça', 'SIM', t(8), t(18), 60],
    ['Quarta', 'SIM', t(8), t(18), 60],
    ['Quinta', 'SIM', t(8), t(18), 60],
    ['Sexta', 'SIM', t(8), t(18), 60],
    ['Sábado', 'SIM', t(8), t(14), 0],
    ['Domingo', 'NÃO', t(8), t(18), 0],
  ]
  days.forEach((d, i) => {
    const r = 3 + i
    cfg.getCell(r, 1).value = d[0]
    cfg.getCell(r, 1).font = { bold: true }
    for (let c = 2; c <= 5; c++) {
      cfg.getCell(r, c).value = d[c - 1]
      input(cfg.getCell(r, c))
      cfg.getCell(r, c).alignment = { horizontal: 'center' }
    }
    cfg.getCell(r, 3).numFmt = 'hh:mm'
    cfg.getCell(r, 4).numFmt = 'hh:mm'
    cfg.getCell(r, 2).dataValidation = { type: 'list', allowBlank: false, formulae: ['"SIM,NÃO"'] }
    cfg.getCell(r, 6).value = { formula: `IF(B${r}="SIM",ROUND(MAX(0,(D${r}-C${r})*24-E${r}/60),2),0)` }
    cfg.getCell(r, 6).numFmt = '0.0'
    cfg.getCell(r, 6).alignment = { horizontal: 'center' }
  })
  cfg.getCell('A11').value = 'FUNÇÕES E COBERTURA MÍNIMA'
  cfg.getCell('A11').font = { bold: true, size: 14, color: { argb: RED } }
  cfg.getCell('A12').value = 'Função'
  cfg.getCell('B12').value = 'Mínimo por dia'
  head(cfg.getCell('A12'))
  head(cfg.getCell('B12'))
  const roles = [['Mecânico', 4], ['Balconista', 2], [null, null], [null, null]]
  roles.forEach(([n, m], i) => {
    cfg.getCell(13 + i, 1).value = n
    cfg.getCell(13 + i, 2).value = m
    input(cfg.getCell(13 + i, 1))
    input(cfg.getCell(13 + i, 2))
    cfg.getCell(13 + i, 2).alignment = { horizontal: 'center' }
  })
  cfg.getCell('A19').value = 'Limite de horas semanais (alerta)'
  cfg.getCell('A19').font = { bold: true }
  cfg.getCell('B19').value = 44
  input(cfg.getCell('B19'))
  cfg.getCell('B19').alignment = { horizontal: 'center' }

  cfg.getCell('A21').value = 'MESES (lista usada na aba Escala)'
  cfg.getCell('A21').font = { bold: true }
  ;['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'].forEach((m, i) => {
    cfg.getCell(22 + i, 1).value = m
    cfg.getCell(22 + i, 1).font = { color: { argb: 'FF888888' } }
  })

  // ---------- Funcionários ----------
  const fn = wb.addWorksheet('Funcionários', { properties: { tabColor: { argb: YEL } }, views: [{ state: 'frozen', ySplit: 1 }] })
  fn.columns = [{ width: 28 }, { width: 18 }, { width: 10 }, { width: 8 }, { width: 22 }, { width: 36 }]
  ;['Nome completo', 'Função', 'Ativo?', 'Pos.', 'Total de horas semanais', 'Observações'].forEach((h, i) => {
    fn.getCell(1, i + 1).value = h
    head(fn.getCell(1, i + 1))
  })
  fn.getRow(1).height = 32
  const names = [
    ...Array.from({ length: 7 }, (_, i) => [`Mecânico ${i + 1}`, 'Mecânico']),
    ...Array.from({ length: 3 }, (_, i) => [`Balconista ${i + 1}`, 'Balconista']),
  ]
  for (let i = 0; i < SLOTS; i++) {
    const r = 2 + i
    const n = names[i]
    fn.getCell(r, 1).value = n ? n[0] : null
    fn.getCell(r, 2).value = n ? n[1] : null
    fn.getCell(r, 3).value = n ? 'SIM' : null
    ;[1, 2, 3, 6].forEach((c) => input(fn.getCell(r, c)))
    fn.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: ['Config!$A$13:$A$16'] }
    fn.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['"SIM,NÃO"'] }
    fn.getCell(r, 3).alignment = { horizontal: 'center' }
    fn.getCell(r, 4).value = { formula: `IF(AND(A${r}<>"",C${r}="SIM"),COUNTIFS($C$2:C${r},"SIM",$A$2:A${r},"<>")-1,"")` }
    fn.getCell(r, 4).alignment = { horizontal: 'center' }
    fn.getCell(r, 4).font = { color: { argb: 'FF888888' } }
    fn.getCell(r, 5).value = {
      formula: `IF(D${r}="","",SUM(Config!$F$3:$F$8)-IF(COUNTIF(Config!$B$3:$B$7,"SIM")=0,0,SUMIF(Config!$B$3:$B$7,"SIM",Config!$F$3:$F$7)/COUNTIF(Config!$B$3:$B$7,"SIM")))`,
    }
    fn.getCell(r, 5).numFmt = '0.0"h"'
    fn.getCell(r, 5).alignment = { horizontal: 'center' }
  }

  // ---------- Ajustes ----------
  const aj = wb.addWorksheet('Ajustes', { properties: { tabColor: { argb: YEL } }, views: [{ state: 'frozen', ySplit: 1 }] })
  aj.columns = [{ width: 14 }, { width: 28 }, { width: 14 }, { width: 14 }, { width: 40 }]
  ;['Data', 'Funcionário', 'Situação (T/F)', 'Chave (auto)', 'Observação'].forEach((h, i) => {
    aj.getCell(1, i + 1).value = h
    head(aj.getCell(1, i + 1))
  })
  for (let r = 2; r <= 500; r++) {
    ;[1, 2, 3, 5].forEach((c) => (r <= 60 ? input(aj.getCell(r, c)) : null))
    aj.getCell(r, 1).numFmt = 'dd/mm/yyyy'
    aj.getCell(r, 4).value = { formula: `IFERROR(IF(OR(A${r}="",B${r}=""),"",(YEAR(A${r})*10000+MONTH(A${r})*100+DAY(A${r}))&"|"&B${r}),"")` }
    aj.getCell(r, 4).font = { color: { argb: 'FFAAAAAA' } }
  }
  aj.dataValidation = undefined
  for (let r = 2; r <= 500; r++) {
    aj.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['"T,F"'] }
    aj.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: [`${F}!$A$2:$A$41`] }
  }

  // ---------- Escala ----------
  const es = wb.addWorksheet('Escala', {
    properties: { tabColor: { argb: RED } },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  es.getColumn(1).width = 26
  es.getColumn(2).width = 14
  es.getColumn(3).width = 6
  for (let c = GRID_FIRST; c < GRID_FIRST + DAYS; c++) es.getColumn(c).width = 4.6
  const sum0 = GRID_FIRST + DAYS // AI
  ;[14, 14, 12, 14].forEach((w, i) => (es.getColumn(sum0 + i).width = w))

  es.getCell('A1').value = 'ESCALA DA OFICINA'
  es.getCell('A1').font = { bold: true, size: 16, color: { argb: RED } }
  es.getCell('A2').value = 'Escolha o MÊS ►'
  es.getCell('A3').value = 'Escolha o ANO ►'
  ;['A2', 'A3'].forEach((a) => (es.getCell(a).font = { bold: true }))
  es.getCell('B2').value = { formula: 'INDEX(Config!$A$22:$A$33,MONTH(TODAY()))' }
  es.getCell('B3').value = { formula: 'YEAR(TODAY())' }
  ;['B2', 'B3'].forEach((a) => {
    input(es.getCell(a))
    es.getCell(a).font = { bold: true }
    es.getCell(a).alignment = { horizontal: 'center' }
  })
  es.getCell('B2').dataValidation = { type: 'list', allowBlank: false, formulae: ['Config!$A$22:$A$33'] }
  es.getCell('B3').dataValidation = { type: 'whole', operator: 'between', formulae: [2000, 2100], showErrorMessage: true, errorTitle: 'Ano inválido', error: 'Digite um ano entre 2000 e 2100.' }
  es.getCell('C2').value = { formula: 'DATE($B$3,MATCH($B$2,Config!$A$22:$A$33,0),1)' }
  es.mergeCells('C2:H3')
  es.getCell('C2').numFmt = 'mmmm/yyyy'
  es.getCell('C2').font = { bold: true, size: 18, color: { argb: RED } }
  es.getCell('C2').alignment = { horizontal: 'left', vertical: 'middle' }
  es.getCell('J2').value = 'T = trabalha   F = folga   ·   verde = trabalha · vermelho = folga · azul = sábado · cinza = domingo'
  es.getCell('J2').font = { italic: true, color: { argb: 'FF666666' } }

  ;['Funcionário', 'Função', 'Pos.'].forEach((h, i) => {
    es.mergeCells(4, i + 1, 5, i + 1)
    es.getCell(4, i + 1).value = h
    head(es.getCell(4, i + 1))
  })
  for (let n = 1; n <= DAYS; n++) {
    const c = GRID_FIRST + n - 1
    const L = letter(c)
    es.getCell(4, c).value = { formula: `IF(DAY(EOMONTH($C$2,0))>=${n},DATE(YEAR($C$2),MONTH($C$2),${n}),"")` }
    es.getCell(4, c).numFmt = 'd'
    es.getCell(5, c).value = { formula: `IF(${L}4="","",CHOOSE(WEEKDAY(${L}4,2),"Seg","Ter","Qua","Qui","Sex","Sáb","Dom"))` }
    head(es.getCell(4, c))
    head(es.getCell(5, c))
    es.getCell(5, c).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 8 }
    // linhas auxiliares (ocultas)
    es.getCell(56, c).value = { formula: `IF(${L}4="",0,${L}4-WEEKDAY(${L}4,2)+1)` }
    es.getCell(57, c).value = { formula: `IF(${L}4="",0,INDEX(Config!$F$3:$F$9,WEEKDAY(${L}4,2)))` }
    es.getCell(58, c).value = { formula: `IF(${L}4="",0,WEEKDAY(${L}4,2))` }
  }
  ;['Dias trabalhados', 'Folgas (seg–sáb)', 'Horas no mês', 'Horas semanais (padrão)'].forEach((h, i) => {
    es.mergeCells(4, sum0 + i, 5, sum0 + i)
    es.getCell(4, sum0 + i).value = h
    head(es.getCell(4, sum0 + i))
  })
  es.getRow(4).height = 20
  es.getCell('A56').value = 'auxiliar: segunda da semana'
  es.getCell('A57').value = 'auxiliar: horas do dia'
  es.getCell('A58').value = 'auxiliar: dia da semana (1=seg … 7=dom)'
  ;[56, 57, 58].forEach((r) => (es.getRow(r).hidden = true))

  for (let r = FIRST; r <= LAST; r++) {
    const e = r - FIRST + 2 // linha na aba Funcionários
    es.getCell(r, 1).value = { formula: `IF(AND(${F}!$A${e}<>"",${F}!$C${e}="SIM"),${F}!$A${e},"")` }
    es.getCell(r, 1).font = { bold: true }
    es.getCell(r, 2).value = { formula: `IF($A${r}="","",${F}!$B${e})` }
    es.getCell(r, 3).value = { formula: `IF($A${r}="","",${F}!$D${e})` }
    es.getCell(r, 3).font = { color: { argb: 'FF999999' } }
    es.getCell(r, 3).alignment = { horizontal: 'center' }
    for (let n = 1; n <= DAYS; n++) {
      const c = GRID_FIRST + n - 1
      const L = letter(c)
      const key = `(YEAR(${L}$4)*10000+MONTH(${L}$4)*100+DAY(${L}$4))&"|"&$A${r}`
      const ov = `IFERROR(INDEX(Ajustes!$C$2:$C$500,MATCH(${key},Ajustes!$D$2:$D$500,0)),"")`
      es.getCell(r, c).value = {
        formula:
          `IF(OR(${L}$4="",$A${r}=""),"",IF(OR(${L}$58=7,INDEX(Config!$B$3:$B$9,MAX(1,${L}$58))<>"SIM"),"F",` +
          `IF(${ov}<>"",UPPER(${ov}),IF(1+MOD($C${r}+ROUND((${L}$56-25569+3)/7,0),5)=${L}$58,"F","T"))))`,
      }
      es.getCell(r, c).alignment = { horizontal: 'center' }
      es.getCell(r, c).font = { bold: true, size: 9 }
      es.getCell(r, c).border = { top: { style: 'hair' }, bottom: { style: 'hair' }, left: { style: 'hair' }, right: { style: 'hair' } }
    }
    const rng = `${D1}${r}:${DN}${r}`
    es.getCell(r, sum0).value = { formula: `IF($A${r}="","",COUNTIF(${rng},"T"))` }
    es.getCell(r, sum0 + 1).value = { formula: `IF($A${r}="","",COUNTIFS(${rng},"F",$${D1}$58:$${DN}$58,"<7"))` }
    es.getCell(r, sum0 + 2).value = { formula: `IF($A${r}="","",SUMIF(${rng},"T",$${D1}$57:$${DN}$57))` }
    es.getCell(r, sum0 + 2).numFmt = '0.0'
    es.getCell(r, sum0 + 3).value = { formula: `IF($A${r}="","",${F}!$E${e})` }
    es.getCell(r, sum0 + 3).numFmt = '0.0'
    for (let k = 0; k < 4; k++) es.getCell(r, sum0 + k).alignment = { horizontal: 'center' }
  }

  // cobertura por função
  es.getCell('A47').value = 'COBERTURA POR DIA (pessoas trabalhando)'
  es.getCell('A47').font = { bold: true, color: { argb: RED } }
  es.getCell('C47').value = 'Mín.'
  es.getCell('C47').font = { bold: true, size: 9 }
  for (let k = 0; k < 4; k++) {
    const r = 48 + k
    es.getCell(r, 1).value = { formula: `IF(Config!$A${13 + k}="","",Config!$A${13 + k})` }
    es.getCell(r, 2).value = 'trabalhando'
    es.getCell(r, 2).font = { color: { argb: 'FF888888' }, size: 9 }
    es.getCell(r, 3).value = { formula: `IF($A${r}="","",Config!$B${13 + k})` }
    es.getCell(r, 3).alignment = { horizontal: 'center' }
    for (let n = 1; n <= DAYS; n++) {
      const L = letter(GRID_FIRST + n - 1)
      es.getCell(r, GRID_FIRST + n - 1).value = {
        formula: `IF(OR($A${r}="",${L}$4=""),"",COUNTIFS($B$${FIRST}:$B$${LAST},$A${r},${L}$${FIRST}:${L}$${LAST},"T"))`,
      }
      es.getCell(r, GRID_FIRST + n - 1).alignment = { horizontal: 'center' }
      es.getCell(r, GRID_FIRST + n - 1).font = { size: 9, bold: true }
    }
  }

  const grid = `${D1}${FIRST}:${DN}${LAST}`
  es.addConditionalFormatting({
    ref: grid,
    rules: [
      { type: 'expression', priority: 1, formulae: [`AND(${D1}$58=7,${D1}${FIRST}<>"")`], style: cf('FFE3E3E8') },
      { type: 'cellIs', priority: 2, operator: 'equal', formulae: ['"F"'], style: cf('FFFAD4D4') },
      { type: 'expression', priority: 3, formulae: [`AND(${D1}$58=6,${D1}${FIRST}="T")`], style: cf('FFD6E6FA') },
      { type: 'cellIs', priority: 4, operator: 'equal', formulae: ['"T"'], style: cf('FFD6F2DC') },
    ],
  })
  es.addConditionalFormatting({
    ref: `${D1}4:${DN}5`,
    rules: [
      { type: 'expression', priority: 5, formulae: [`${D1}$58=6`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FF2563EB' } } } },
      { type: 'expression', priority: 6, formulae: [`${D1}$58=7`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FF6B7280' } } } },
    ],
  })
  es.addConditionalFormatting({
    ref: `${D1}48:${DN}51`,
    rules: [{ type: 'expression', priority: 7, formulae: [`AND(${D1}48<>"",${D1}48<$C48,${D1}$58<7)`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFF8A8A' } }, font: { bold: true } } }],
  })

  // ---------- Folgas por pessoa ----------
  const pp = wb.addWorksheet('Folgas por pessoa', { properties: { tabColor: { argb: RED } }, views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }] })
  pp.getColumn(1).width = 14
  pp.getColumn(2).width = 6
  pp.getColumn(3).width = 3
  for (let c = GRID_FIRST; c < GRID_FIRST + DAYS; c++) pp.getColumn(c).width = 4.6
  ;[10, 11, 12, 46].forEach((w, i) => (pp.getColumn(sum0 + i).width = w))
  pp.getCell('A1').value = 'FOLGAS POR FUNCIONÁRIO'
  pp.getCell('A1').font = { bold: true, size: 16, color: { argb: RED } }
  pp.getCell('A2').value = 'Funcionário ►'
  pp.getCell('A3').value = 'Ano ►'
  ;['A2', 'A3'].forEach((a) => (pp.getCell(a).font = { bold: true }))
  pp.mergeCells('B2:H2')
  pp.mergeCells('B3:H3')
  pp.getCell('B2').value = 'Mecânico 1'
  pp.getCell('B3').value = { formula: 'YEAR(TODAY())' }
  ;['B2', 'B3'].forEach((a) => {
    input(pp.getCell(a))
    pp.getCell(a).font = { bold: true, size: 12 }
    pp.getCell(a).alignment = { horizontal: 'center' }
  })
  pp.getCell('B2').dataValidation = { type: 'list', allowBlank: false, formulae: [`${F}!$A$2:$A$41`] }
  pp.getCell('B3').dataValidation = { type: 'whole', operator: 'between', formulae: [2000, 2100], showErrorMessage: true, errorTitle: 'Ano inválido', error: 'Digite um ano entre 2000 e 2100.' }
  const mrow = `MATCH($B$2,${F}!$A$2:$A$41,0)`
  pp.getCell('J2').value = 'Função:'
  pp.getCell('K2').value = { formula: `IFERROR(INDEX(${F}!$B$2:$B$41,${mrow}),"")` }
  pp.getCell('J3').value = 'Horas semanais:'
  pp.getCell('K3').value = { formula: `IFERROR(INDEX(${F}!$E$2:$E$41,${mrow}),"")` }
  pp.getCell('K3').numFmt = '0.0"h"'
  pp.getCell('M2').value = 'Pos. (rodízio):'
  pp.getCell('N2').value = { formula: `IFERROR(IF(INDEX(${F}!$C$2:$C$41,${mrow})="SIM",INDEX(${F}!$D$2:$D$41,${mrow}),""),"")` }
  pp.getCell('M3').value = 'Obs.: funcionário inativo não aparece no rodízio.'
  ;['J2', 'J3', 'M2'].forEach((a) => (pp.getCell(a).font = { bold: true }))
  ;['K2', 'K3', 'N2'].forEach((a) => (pp.getCell(a).alignment = { horizontal: 'left' }))
  pp.getCell('M3').font = { italic: true, color: { argb: 'FF888888' }, size: 9 }
  // cabeçalho
  ;['Mês', 'nº'].forEach((h, i) => {
    pp.mergeCells(4, i + 1, 5, i + 1)
    pp.getCell(4, i + 1).value = h
    head(pp.getCell(4, i + 1))
  })
  pp.mergeCells(4, 3, 5, 3)
  head(pp.getCell(4, 3))
  for (let n = 1; n <= DAYS; n++) {
    pp.mergeCells(4, GRID_FIRST + n - 1, 5, GRID_FIRST + n - 1)
    pp.getCell(4, GRID_FIRST + n - 1).value = n
    head(pp.getCell(4, GRID_FIRST + n - 1))
  }
  ;['Folgas (seg–sáb)', 'Dias trabalhados', 'Domingos', 'Dias de folga (seg–sáb)'].forEach((h, i) => {
    pp.mergeCells(4, sum0 + i, 5, sum0 + i)
    pp.getCell(4, sum0 + i).value = h
    head(pp.getCell(4, sum0 + i))
  })
  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  const DATE0 = 22 // linhas auxiliares: datas
  const OFF0 = 38 // linhas auxiliares: dia da folga
  pp.getCell(DATE0 - 1, 1).value = 'auxiliar: datas'
  pp.getCell(OFF0 - 1, 1).value = 'auxiliar: dias de folga'
  for (let m = 0; m < 12; m++) {
    const r = 6 + m
    pp.getCell(r, 1).value = MONTHS[m]
    pp.getCell(r, 1).font = { bold: true }
    pp.getCell(r, 2).value = m + 1
    pp.getCell(r, 2).font = { color: { argb: 'FF999999' } }
    pp.getCell(r, 2).alignment = { horizontal: 'center' }
    for (let n = 1; n <= DAYS; n++) {
      const c = GRID_FIRST + n - 1
      const L = letter(c)
      const dcell = `${L}${DATE0 + m}`
      pp.getCell(DATE0 + m, c).value = { formula: `IF(DAY(EOMONTH(DATE($B$3,$B${r},1),0))>=${n},DATE($B$3,$B${r},${n}),"")` }
      pp.getCell(DATE0 + m, c).numFmt = 'dd/mm'
      const key = `(YEAR(${dcell})*10000+MONTH(${dcell})*100+DAY(${dcell}))&"|"&$B$2`
      const ov = `IFERROR(INDEX(Ajustes!$C$2:$C$500,MATCH(${key},Ajustes!$D$2:$D$500,0)),"")`
      pp.getCell(r, c).value = {
        formula:
          `IF(OR($N$2="",${dcell}=""),"",IF(OR(WEEKDAY(${dcell},2)=7,INDEX(Config!$B$3:$B$9,WEEKDAY(${dcell},2))<>"SIM"),"F",` +
          `IF(${ov}<>"",UPPER(${ov}),IF(1+MOD($N$2+ROUND(((${dcell}-WEEKDAY(${dcell},2)+1)-25569+3)/7,0),5)=WEEKDAY(${dcell},2),"F","T"))))`,
      }
      pp.getCell(r, c).alignment = { horizontal: 'center' }
      pp.getCell(r, c).font = { bold: true, size: 9 }
      pp.getCell(r, c).border = { top: { style: 'hair' }, bottom: { style: 'hair' }, left: { style: 'hair' }, right: { style: 'hair' } }
      pp.getCell(OFF0 + m, c).value = { formula: `IF(AND(${L}${r}="F",${dcell}<>""),IF(WEEKDAY(${dcell},2)<7,${n},""),"")` }
    }
    const rng = `${D1}${r}:${DN}${r}`
    pp.getCell(r, sum0).value = { formula: `IF($N$2="","",COUNT(${D1}${OFF0 + m}:${DN}${OFF0 + m}))` }
    pp.getCell(r, sum0 + 1).value = { formula: `IF($N$2="","",COUNTIF(${rng},"T"))` }
    pp.getCell(r, sum0 + 2).value = { formula: `IF($N$2="","",COUNTIF(${D1}${DATE0 + m}:${DN}${DATE0 + m},">0")-COUNTIF(${rng},"T")-COUNT(${D1}${OFF0 + m}:${DN}${OFF0 + m}))` }
    pp.getCell(r, sum0 + 3).value = { formula: `IF($N$2="","",_xlfn.TEXTJOIN(", ",TRUE,${D1}${OFF0 + m}:${DN}${OFF0 + m}))` }
    for (let k = 0; k < 3; k++) pp.getCell(r, sum0 + k).alignment = { horizontal: 'center' }
    pp.getCell(r, sum0 + 3).font = { bold: true, color: { argb: 'FFB11C1C' } }
  }
  pp.getCell(18, 1).value = 'Total no ano'
  pp.getCell(18, 1).font = { bold: true }
  pp.getCell(18, sum0).value = { formula: `SUM(${letter(sum0)}6:${letter(sum0)}17)` }
  pp.getCell(18, sum0 + 1).value = { formula: `SUM(${letter(sum0 + 1)}6:${letter(sum0 + 1)}17)` }
  ;[sum0, sum0 + 1].forEach((c) => {
    pp.getCell(18, c).font = { bold: true }
    pp.getCell(18, c).alignment = { horizontal: 'center' }
  })
  for (let r = DATE0 - 1; r <= OFF0 + 11; r++) pp.getRow(r).hidden = true
  pp.addConditionalFormatting({
    ref: `${D1}6:${DN}17`,
    rules: [
      { type: 'expression', priority: 1, formulae: [`AND(${D1}${DATE0}<>"",WEEKDAY(${D1}${DATE0},2)=7)`], style: cf('FFE3E3E8') },
      { type: 'cellIs', priority: 2, operator: 'equal', formulae: ['"F"'], style: cf('FFFAD4D4') },
      { type: 'expression', priority: 3, formulae: [`AND(${D1}${DATE0}<>"",WEEKDAY(${D1}${DATE0},2)=6,${D1}6="T")`], style: cf('FFD6E6FA') },
      { type: 'cellIs', priority: 4, operator: 'equal', formulae: ['"T"'], style: cf('FFD6F2DC') },
    ],
  })

  // ---------- Horas semanais ----------
  const hs = wb.addWorksheet('Horas semanais', { properties: { tabColor: { argb: RED } }, views: [{ state: 'frozen', xSplit: 2, ySplit: 5 }] })
  hs.columns = [{ width: 26 }, { width: 14 }, ...Array(6).fill({ width: 15 }), { width: 14 }, { width: 14 }]
  hs.getCell('A1').value = 'TOTAL DE HORAS SEMANAIS'
  hs.getCell('A1').font = { bold: true, size: 16, color: { argb: RED } }
  hs.getCell('A2').value = 'Mês:'
  hs.getCell('B2').value = { formula: 'Escala!$C$2' }
  hs.getCell('B2').numFmt = 'mmmm/yyyy'
  hs.getCell('B2').font = { bold: true }
  hs.getCell('D2').value = 'Limite semanal (alerta):'
  hs.getCell('F2').value = { formula: 'Config!$B$19' }
  hs.getCell('A3').value = 'Semanas nas pontas do mês somam só os dias do mês escolhido. Vermelho = acima do limite.'
  hs.getCell('A3').font = { italic: true, color: { argb: 'FF666666' } }
  ;['Funcionário', 'Função'].forEach((h, i) => {
    hs.mergeCells(4, i + 1, 5, i + 1)
    hs.getCell(4, i + 1).value = h
    head(hs.getCell(4, i + 1))
  })
  for (let w = 0; w < 6; w++) {
    const c = 3 + w
    const L = letter(c)
    hs.getCell(4, c).value = { formula: `IF(Escala!$C$2-WEEKDAY(Escala!$C$2,2)+1+${7 * w}>EOMONTH(Escala!$C$2,0),"",Escala!$C$2-WEEKDAY(Escala!$C$2,2)+1+${7 * w})` }
    hs.getCell(4, c).numFmt = '"Semana de "dd/mm'
    hs.getCell(5, c).value = 'horas'
    head(hs.getCell(4, c))
    head(hs.getCell(5, c))
  }
  ;['Total no mês', 'Média semanal'].forEach((h, i) => {
    hs.mergeCells(4, 9 + i, 5, 9 + i)
    hs.getCell(4, 9 + i).value = h
    head(hs.getCell(4, 9 + i))
  })
  for (let r = FIRST; r <= LAST; r++) {
    hs.getCell(r, 1).value = { formula: `Escala!$A${r}` }
    hs.getCell(r, 1).font = { bold: true }
    hs.getCell(r, 2).value = { formula: `Escala!$B${r}` }
    for (let w = 0; w < 6; w++) {
      const L = letter(3 + w)
      hs.getCell(r, 3 + w).value = {
        formula: `IF(OR($A${r}="",${L}$4=""),"",SUMIFS(Escala!$${D1}$57:$${DN}$57,Escala!$${D1}$56:$${DN}$56,${L}$4,Escala!$${D1}${r}:$${DN}${r},"T"))`,
      }
      hs.getCell(r, 3 + w).numFmt = '0.0'
      hs.getCell(r, 3 + w).alignment = { horizontal: 'center' }
    }
    hs.getCell(r, 9).value = { formula: `IF($A${r}="","",SUM(C${r}:H${r}))` }
    hs.getCell(r, 10).value = { formula: `IF($A${r}="","",IF(COUNT(C${r}:H${r})=0,0,AVERAGE(C${r}:H${r})))` }
    ;[9, 10].forEach((c) => { hs.getCell(r, c).numFmt = '0.0'; hs.getCell(r, c).alignment = { horizontal: 'center' } })
  }
  hs.addConditionalFormatting({
    ref: `C${FIRST}:H${LAST}`,
    rules: [{ type: 'expression', priority: 1, formulae: [`AND(ISNUMBER(C${FIRST}),C${FIRST}>$F$2)`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFF8A8A' } } } }],
  })

  // ordem das abas: Escala primeiro
  wb.views = [{ activeTab: 4 }]
  return wb
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'Escala-Oficina.xlsx')
  await buildWorkbook().xlsx.writeFile(out)
  console.log('Planilha gerada:', out)
}
