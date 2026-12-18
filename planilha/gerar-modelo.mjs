// Gera "Escala-Oficina-Modelo.xlsx": layout da planilha MENSAL (ano/mês, legenda, totais por pessoa)
// com as regras da oficina (rodízio semanal, domingo de folga) e cores vermelho/branco/amarelo.
// Só usa fórmulas compatíveis com Google Sheets (sem tabelas do Excel nem referências estruturadas).
// Uso: npm run modelo
import ExcelJS from 'exceljs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const RED = 'FFD62828'
const DARK = 'FF9B1C1C'
const YEL = 'FFFFC72C'
const CREAM = 'FFFFF3C4'
const WHITE = 'FFFFFFFF'
const SLOTS = 40
const R1 = 11 // primeira linha de funcionário
const RN = R1 + SLOTS - 1 // 50
const C1 = 7 // primeira coluna de dia (G)
const DAYS = 31
const CN = C1 + DAYS - 1 // AK (37)
const HELP_MON = 60
const HELP_HRS = 61
const HELP_WD = 62
const M = 'MENSAL'
const FP = "'FOLGAS POR PESSOA'"
const HSN = "'HORAS SEMANAIS'"

const letter = (n) => {
  let s = ''
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}
const G1 = letter(C1)
const GN = letter(CN)
const solid = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
const cf = (argb, font) => ({ fill: { type: 'pattern', pattern: 'solid', bgColor: { argb } }, ...(font ? { font } : {}) })
const thin = { style: 'thin', color: { argb: 'FFE5CFC9' } }
const box = { top: thin, bottom: thin, left: thin, right: thin }
const head = (cell, bg = RED) => {
  cell.font = { bold: true, color: { argb: WHITE } }
  cell.fill = solid(bg)
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  cell.border = box
}
const input = (cell) => {
  cell.fill = solid(CREAM)
  cell.border = box
}

export function buildModelo() {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Escala da Oficina'

  // ================= MENSAL =================
  const ms = wb.addWorksheet(M, {
    properties: { tabColor: { argb: RED } },
    views: [{ showGridLines: false, state: 'frozen', xSplit: 6, ySplit: 10 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  })
  ms.getColumn(1).width = 1.7
  ;[26, 14, 9, 6, 16].forEach((w, i) => (ms.getColumn(2 + i).width = w))
  for (let c = C1; c <= CN; c++) ms.getColumn(c).width = 4.8
  ;[13, 13, 13, 32].forEach((w, i) => (ms.getColumn(CN + 1 + i).width = w))
  const T1 = CN + 1 // dias trabalhados
  const lastCol = CN + 4

  ms.mergeCells(2, 2, 2, lastCol)
  const banner = ms.getCell('B2')
  banner.value = '[ ESCALA DA OFICINA ]  —  ESCALA DE TRABALHO MENSAL'
  banner.font = { bold: true, size: 16, color: { argb: YEL } }
  banner.fill = solid(RED)
  banner.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
  ms.getRow(2).height = 30

  ms.getCell('B4').value = 'SELECIONE O ANO'
  ms.getCell('B5').value = 'SELECIONE O MÊS'
  ;['B4', 'B5'].forEach((a) => (ms.getCell(a).font = { bold: true }))
  ms.getCell('C4').value = { formula: 'YEAR(TODAY())' }
  ms.getCell('C5').value = { formula: 'INDEX(CONFIG!$A$22:$A$33,MONTH(TODAY()))' }
  ;['C4', 'C5'].forEach((a) => {
    input(ms.getCell(a))
    ms.getCell(a).font = { bold: true }
    ms.getCell(a).alignment = { horizontal: 'center' }
  })
  ms.getCell('C4').dataValidation = { type: 'whole', operator: 'between', formulae: [2000, 2100], showErrorMessage: true, errorTitle: 'Ano inválido', error: 'Digite um ano entre 2000 e 2100.' }
  ms.getCell('C5').dataValidation = { type: 'list', allowBlank: false, formulae: ['CONFIG!$A$22:$A$33'] }

  ms.getCell('E4').value = 'LEGENDA:'
  ms.getCell('E4').font = { bold: true }
  ms.getCell('F4').value = 'T = Trabalho'
  ms.getCell('F5').value = 'F = Folga'
  ms.getCell('F4').fill = solid('FFD6F2DC')
  ms.getCell('F5').fill = solid('FFFAD4D4')
  ;['F4', 'F5'].forEach((a) => {
    ms.getCell(a).font = { bold: true }
    ms.getCell(a).alignment = { horizontal: 'center' }
  })

  // data do mês (título grande)
  ms.mergeCells('G4:Q5')
  ms.getCell('G4').value = { formula: 'DATE($C$4,MATCH($C$5,CONFIG!$A$22:$A$33,0),1)' }
  ms.getCell('G4').numFmt = 'mmmm/yyyy'
  ms.getCell('G4').font = { bold: true, size: 20, color: { argb: RED } }
  ms.getCell('G4').alignment = { horizontal: 'left', vertical: 'middle' }
  ms.getCell('S4').value = 'Verde = trabalha · Vermelho = folga · Azul = sábado · Cinza = domingo'
  ms.getCell('S4').font = { italic: true, color: { argb: 'FF666666' } }
  ms.getCell('S5').value = 'Para trocar um dia específico, use a aba AJUSTES.'
  ms.getCell('S5').font = { italic: true, color: { argb: 'FF666666' } }

  // cabeçalho (linhas 9-10)
  ;['NOME', 'FUNÇÃO', 'ATIVO?', 'POS.', 'TOTAL DE HORAS SEMANAIS'].forEach((h, i) => {
    ms.mergeCells(9, 2 + i, 10, 2 + i)
    ms.getCell(9, 2 + i).value = h
    head(ms.getCell(9, 2 + i), DARK)
  })
  ;['DIAS TRABALHADOS', 'FOLGAS (SEG–SÁB)', 'HORAS NO MÊS', 'OBSERVAÇÃO'].forEach((h, i) => {
    ms.mergeCells(9, T1 + i, 10, T1 + i)
    ms.getCell(9, T1 + i).value = h
    head(ms.getCell(9, T1 + i), DARK)
  })
  ms.getRow(9).height = 18
  ms.getRow(10).height = 18
  for (let n = 1; n <= DAYS; n++) {
    const c = C1 + n - 1
    const L = letter(c)
    ms.getCell(10, c).value = { formula: `IF(DAY(EOMONTH($G$4,0))>=${n},DATE(YEAR($G$4),MONTH($G$4),${n}),"")` }
    ms.getCell(10, c).numFmt = 'd'
    ms.getCell(9, c).value = { formula: `IF(${L}10="","",CHOOSE(WEEKDAY(${L}10,2),"Seg","Ter","Qua","Qui","Sex","Sáb","Dom"))` }
    head(ms.getCell(9, c))
    head(ms.getCell(10, c))
    ms.getCell(9, c).font = { bold: true, color: { argb: WHITE }, size: 8 }
    // auxiliares (ocultas)
    ms.getCell(HELP_MON, c).value = { formula: `IF(${L}10="",0,${L}10-WEEKDAY(${L}10,2)+1)` }
    ms.getCell(HELP_HRS, c).value = { formula: `IF(${L}10="",0,INDEX(CONFIG!$F$3:$F$9,WEEKDAY(${L}10,2)))` }
    ms.getCell(HELP_WD, c).value = { formula: `IF(${L}10="",0,WEEKDAY(${L}10,2))` }
  }
  ms.getCell(HELP_MON, 2).value = 'auxiliar: segunda da semana'
  ms.getCell(HELP_HRS, 2).value = 'auxiliar: horas do dia'
  ms.getCell(HELP_WD, 2).value = 'auxiliar: dia da semana (1=seg … 7=dom)'
  ;[HELP_MON, HELP_HRS, HELP_WD].forEach((r) => (ms.getRow(r).hidden = true))

  const team = [
    ...Array.from({ length: 7 }, (_, i) => [`Mecânico ${i + 1}`, 'Mecânico']),
    ...Array.from({ length: 3 }, (_, i) => [`Balconista ${i + 1}`, 'Balconista']),
  ]
  for (let r = R1; r <= RN; r++) {
    const t = team[r - R1]
    ms.getCell(r, 2).value = t ? t[0] : null
    ms.getCell(r, 3).value = t ? t[1] : null
    ms.getCell(r, 4).value = t ? 'SIM' : null
    ;[2, 3, 4].forEach((c) => input(ms.getCell(r, c)))
    ms.getCell(r, 2).font = { bold: true }
    ms.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['CONFIG!$A$13:$A$16'] }
    ms.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: ['"SIM,NÃO"'] }
    ms.getCell(r, 4).alignment = { horizontal: 'center' }
    ms.getCell(r, 5).value = { formula: `IF(AND($B${r}<>"",$D${r}="SIM"),COUNTIFS($D$${R1}:$D${r},"SIM",$B$${R1}:$B${r},"<>")-1,"")` }
    ms.getCell(r, 5).alignment = { horizontal: 'center' }
    ms.getCell(r, 5).font = { color: { argb: 'FF999999' } }
    ms.getCell(r, 6).value = {
      formula: `IF($E${r}="","",SUM(CONFIG!$F$3:$F$8)-IF(COUNTIF(CONFIG!$B$3:$B$7,"SIM")=0,0,SUMIF(CONFIG!$B$3:$B$7,"SIM",CONFIG!$F$3:$F$7)/COUNTIF(CONFIG!$B$3:$B$7,"SIM")))`,
    }
    ms.getCell(r, 6).numFmt = '0.0"h"'
    ms.getCell(r, 6).alignment = { horizontal: 'center' }
    for (let n = 1; n <= DAYS; n++) {
      const c = C1 + n - 1
      const L = letter(c)
      const key = `(YEAR(${L}$10)*10000+MONTH(${L}$10)*100+DAY(${L}$10))&"|"&$B${r}`
      const ov = `IFERROR(INDEX(AJUSTES!$C$2:$C$500,MATCH(${key},AJUSTES!$D$2:$D$500,0)),"")`
      ms.getCell(r, c).value = {
        formula:
          `IF(OR(${L}$10="",$B${r}="",$D${r}<>"SIM"),"",IF(OR(${L}$${HELP_WD}=7,INDEX(CONFIG!$B$3:$B$9,MAX(1,${L}$${HELP_WD}))<>"SIM"),"F",` +
          `IF(${ov}<>"",UPPER(${ov}),IF(1+MOD($E${r}+ROUND((${L}$${HELP_MON}-25569+3)/7,0),5)=${L}$${HELP_WD},"F","T"))))`,
      }
      ms.getCell(r, c).alignment = { horizontal: 'center' }
      ms.getCell(r, c).font = { bold: true, size: 9 }
      ms.getCell(r, c).border = box
    }
    const rng = `${G1}${r}:${GN}${r}`
    const act = `OR($B${r}="",$D${r}<>"SIM")`
    ms.getCell(r, T1).value = { formula: `IF(${act},"",COUNTIF(${rng},"T"))` }
    ms.getCell(r, T1 + 1).value = { formula: `IF(${act},"",COUNTIFS(${rng},"F",$${G1}$${HELP_WD}:$${GN}$${HELP_WD},"<7"))` }
    ms.getCell(r, T1 + 2).value = { formula: `IF(${act},"",SUMIF(${rng},"T",$${G1}$${HELP_HRS}:$${GN}$${HELP_HRS}))` }
    ms.getCell(r, T1 + 2).numFmt = '0.0"h"'
    for (let k = 0; k < 3; k++) {
      ms.getCell(r, T1 + k).alignment = { horizontal: 'center' }
      ms.getCell(r, T1 + k).border = box
    }
    input(ms.getCell(r, T1 + 3))
  }

  // cobertura por função
  const CV = RN + 2 // 52
  ms.mergeCells(CV, 2, CV, 6)
  ms.getCell(CV, 2).value = 'COBERTURA POR DIA (pessoas trabalhando × mínimo)'
  head(ms.getCell(CV, 2), DARK)
  ms.getCell(CV, 2).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
  for (let k = 0; k < 4; k++) {
    const r = CV + 1 + k
    ms.getCell(r, 2).value = { formula: `IF(CONFIG!$A${13 + k}="","",CONFIG!$A${13 + k})` }
    ms.getCell(r, 2).font = { bold: true }
    ms.getCell(r, 3).value = { formula: `IF($B${r}="","","mín. "&CONFIG!$B${13 + k})` }
    ms.getCell(r, 3).font = { color: { argb: 'FF888888' }, size: 9 }
    ms.getCell(r, 6).value = { formula: `IF($B${r}="","",CONFIG!$B${13 + k})` }
    ms.getCell(r, 6).font = { color: { argb: 'FFFFFFFF' } } // mínimo numérico (usado pelo alerta)
    for (let n = 1; n <= DAYS; n++) {
      const L = letter(C1 + n - 1)
      ms.getCell(r, C1 + n - 1).value = {
        formula: `IF(OR($B${r}="",${L}$10=""),"",COUNTIFS($C$${R1}:$C$${RN},$B${r},${L}$${R1}:${L}$${RN},"T"))`,
      }
      ms.getCell(r, C1 + n - 1).alignment = { horizontal: 'center' }
      ms.getCell(r, C1 + n - 1).font = { bold: true, size: 9 }
      ms.getCell(r, C1 + n - 1).border = box
    }
  }

  const grid = `${G1}${R1}:${GN}${RN}`
  ms.addConditionalFormatting({
    ref: grid,
    rules: [
      { type: 'expression', priority: 1, formulae: [`AND(${G1}$${HELP_WD}=7,${G1}${R1}<>"")`], style: cf('FFE3E3E8', { color: { argb: 'FF555560' } }) },
      { type: 'cellIs', priority: 2, operator: 'equal', formulae: ['"F"'], style: cf('FFFAD4D4', { color: { argb: 'FFB11C1C' } }) },
      { type: 'expression', priority: 3, formulae: [`AND(${G1}$${HELP_WD}=6,${G1}${R1}="T")`], style: cf('FFD6E6FA', { color: { argb: 'FF1D4ED8' } }) },
      { type: 'cellIs', priority: 4, operator: 'equal', formulae: ['"T"'], style: cf('FFD6F2DC', { color: { argb: 'FF1B6B34' } }) },
    ],
  })
  ms.addConditionalFormatting({
    ref: `${G1}9:${GN}10`,
    rules: [
      { type: 'expression', priority: 5, formulae: [`${G1}$${HELP_WD}=6`], style: cf('FF2563EB') },
      { type: 'expression', priority: 6, formulae: [`${G1}$${HELP_WD}=7`], style: cf('FF6B7280') },
    ],
  })
  ms.addConditionalFormatting({
    ref: `B${R1}:B${RN}`,
    rules: [{ type: 'expression', priority: 7, formulae: [`$D${R1}="NÃO"`], style: { font: { color: { argb: 'FFAAAAAA' }, strike: true } } }],
  })
  ms.addConditionalFormatting({
    ref: `${G1}${CV + 1}:${GN}${CV + 4}`,
    rules: [{ type: 'expression', priority: 8, formulae: [`AND(${G1}${CV + 1}<>"",${G1}${CV + 1}<$F${CV + 1},${G1}$${HELP_WD}<7)`], style: cf('FFFF8A8A', { bold: true }) }],
  })

  // ================= FOLGAS POR PESSOA =================
  const pp = wb.addWorksheet('FOLGAS POR PESSOA', { properties: { tabColor: { argb: YEL } }, views: [{ showGridLines: false, state: 'frozen', xSplit: 3, ySplit: 5 }] })
  pp.getColumn(1).width = 14
  pp.getColumn(2).width = 6
  pp.getColumn(3).width = 3
  for (let c = 4; c <= 34; c++) pp.getColumn(c).width = 4.8
  ;[11, 11, 11, 46].forEach((w, i) => (pp.getColumn(35 + i).width = w))
  pp.mergeCells('A1:AL1')
  pp.getCell('A1').value = '[ ESCALA DA OFICINA ]  —  FOLGAS POR FUNCIONÁRIO'
  pp.getCell('A1').font = { bold: true, size: 15, color: { argb: YEL } }
  pp.getCell('A1').fill = solid(RED)
  pp.getCell('A1').alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
  pp.getRow(1).height = 26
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
  pp.getCell('B2').dataValidation = { type: 'list', allowBlank: false, formulae: [`${M}!$B$${R1}:$B$${RN}`] }
  pp.getCell('B3').dataValidation = { type: 'whole', operator: 'between', formulae: [2000, 2100], showErrorMessage: true, errorTitle: 'Ano inválido', error: 'Digite um ano entre 2000 e 2100.' }
  const mrow = `MATCH($B$2,${M}!$B$${R1}:$B$${RN},0)`
  pp.getCell('J2').value = 'Função:'
  pp.getCell('K2').value = { formula: `IFERROR(INDEX(${M}!$C$${R1}:$C$${RN},${mrow}),"")` }
  pp.getCell('J3').value = 'Horas semanais:'
  pp.getCell('K3').value = { formula: `IFERROR(INDEX(${M}!$F$${R1}:$F$${RN},${mrow}),"")` }
  pp.getCell('K3').numFmt = '0.0"h"'
  pp.getCell('M2').value = 'Pos. (rodízio):'
  pp.getCell('N2').value = { formula: `IFERROR(INDEX(${M}!$E$${R1}:$E$${RN},${mrow}),"")` }
  pp.getCell('M3').value = 'Funcionário inativo não entra no rodízio.'
  ;['J2', 'J3', 'M2'].forEach((a) => (pp.getCell(a).font = { bold: true }))
  ;['K2', 'K3', 'N2'].forEach((a) => (pp.getCell(a).alignment = { horizontal: 'left' }))
  pp.getCell('M3').font = { italic: true, color: { argb: 'FF888888' }, size: 9 }
  ;['Mês', 'nº', ''].forEach((h, i) => {
    pp.mergeCells(4, i + 1, 5, i + 1)
    pp.getCell(4, i + 1).value = h
    head(pp.getCell(4, i + 1), DARK)
  })
  for (let n = 1; n <= DAYS; n++) {
    pp.mergeCells(4, 3 + n, 5, 3 + n)
    pp.getCell(4, 3 + n).value = n
    head(pp.getCell(4, 3 + n))
  }
  ;['FOLGAS (SEG–SÁB)', 'DIAS TRABALHADOS', 'DOMINGOS', 'DIAS DE FOLGA (SEG–SÁB)'].forEach((h, i) => {
    pp.mergeCells(4, 35 + i, 5, 35 + i)
    pp.getCell(4, 35 + i).value = h
    head(pp.getCell(4, 35 + i), DARK)
  })
  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  const DATE0 = 22
  const OFF0 = 38
  for (let m = 0; m < 12; m++) {
    const r = 6 + m
    pp.getCell(r, 1).value = MONTHS[m]
    pp.getCell(r, 1).font = { bold: true }
    pp.getCell(r, 2).value = m + 1
    pp.getCell(r, 2).font = { color: { argb: 'FF999999' } }
    pp.getCell(r, 2).alignment = { horizontal: 'center' }
    for (let n = 1; n <= DAYS; n++) {
      const c = 3 + n
      const L = letter(c)
      const d = `${L}${DATE0 + m}`
      pp.getCell(DATE0 + m, c).value = { formula: `IF(DAY(EOMONTH(DATE($B$3,$B${r},1),0))>=${n},DATE($B$3,$B${r},${n}),"")` }
      pp.getCell(DATE0 + m, c).numFmt = 'dd/mm'
      const key = `(YEAR(${d})*10000+MONTH(${d})*100+DAY(${d}))&"|"&$B$2`
      const ov = `IFERROR(INDEX(AJUSTES!$C$2:$C$500,MATCH(${key},AJUSTES!$D$2:$D$500,0)),"")`
      pp.getCell(r, c).value = {
        formula:
          `IF(OR($N$2="",${d}=""),"",IF(OR(WEEKDAY(${d},2)=7,INDEX(CONFIG!$B$3:$B$9,WEEKDAY(${d},2))<>"SIM"),"F",` +
          `IF(${ov}<>"",UPPER(${ov}),IF(1+MOD($N$2+ROUND(((${d}-WEEKDAY(${d},2)+1)-25569+3)/7,0),5)=WEEKDAY(${d},2),"F","T"))))`,
      }
      pp.getCell(r, c).alignment = { horizontal: 'center' }
      pp.getCell(r, c).font = { bold: true, size: 9 }
      pp.getCell(r, c).border = box
      pp.getCell(OFF0 + m, c).value = { formula: `IF(AND(${L}${r}="F",${d}<>""),IF(WEEKDAY(${d},2)<7,${n},""),"")` }
    }
    const rng = `D${r}:AH${r}`
    pp.getCell(r, 35).value = { formula: `IF($N$2="","",COUNT(D${OFF0 + m}:AH${OFF0 + m}))` }
    pp.getCell(r, 36).value = { formula: `IF($N$2="","",COUNTIF(${rng},"T"))` }
    pp.getCell(r, 37).value = { formula: `IF($N$2="","",COUNTIF(D${DATE0 + m}:AH${DATE0 + m},">0")-COUNTIF(${rng},"T")-COUNT(D${OFF0 + m}:AH${OFF0 + m}))` }
    pp.getCell(r, 38).value = { formula: `IF($N$2="","",_xlfn.TEXTJOIN(", ",TRUE,D${OFF0 + m}:AH${OFF0 + m}))` }
    for (let k = 35; k <= 37; k++) {
      pp.getCell(r, k).alignment = { horizontal: 'center' }
      pp.getCell(r, k).border = box
    }
    pp.getCell(r, 38).font = { bold: true, color: { argb: 'FFB11C1C' } }
  }
  pp.getCell(18, 1).value = 'Total no ano'
  pp.getCell(18, 1).font = { bold: true }
  pp.getCell(18, 35).value = { formula: 'SUM(AI6:AI17)' }
  pp.getCell(18, 36).value = { formula: 'SUM(AJ6:AJ17)' }
  ;[35, 36].forEach((c) => {
    pp.getCell(18, c).font = { bold: true }
    pp.getCell(18, c).alignment = { horizontal: 'center' }
  })
  pp.getCell(DATE0 - 1, 1).value = 'auxiliar: datas'
  pp.getCell(OFF0 - 1, 1).value = 'auxiliar: dias de folga'
  for (let r = DATE0 - 1; r <= OFF0 + 11; r++) pp.getRow(r).hidden = true
  pp.addConditionalFormatting({
    ref: 'D6:AH17',
    rules: [
      { type: 'expression', priority: 1, formulae: [`AND(D${DATE0}<>"",WEEKDAY(D${DATE0},2)=7)`], style: cf('FFE3E3E8', { color: { argb: 'FF555560' } }) },
      { type: 'cellIs', priority: 2, operator: 'equal', formulae: ['"F"'], style: cf('FFFAD4D4', { color: { argb: 'FFB11C1C' } }) },
      { type: 'expression', priority: 3, formulae: [`AND(D${DATE0}<>"",WEEKDAY(D${DATE0},2)=6,D6="T")`], style: cf('FFD6E6FA', { color: { argb: 'FF1D4ED8' } }) },
      { type: 'cellIs', priority: 4, operator: 'equal', formulae: ['"T"'], style: cf('FFD6F2DC', { color: { argb: 'FF1B6B34' } }) },
    ],
  })

  // ================= AJUSTES =================
  const aj = wb.addWorksheet('AJUSTES', { properties: { tabColor: { argb: YEL } }, views: [{ showGridLines: false, state: 'frozen', ySplit: 1 }] })
  aj.columns = [{ width: 14 }, { width: 28 }, { width: 16 }, { width: 16 }, { width: 44 }]
  ;['DATA', 'FUNCIONÁRIO', 'SITUAÇÃO (T/F)', 'CHAVE (AUTO)', 'OBSERVAÇÃO'].forEach((h, i) => {
    aj.getCell(1, i + 1).value = h
    head(aj.getCell(1, i + 1), DARK)
  })
  for (let r = 2; r <= 500; r++) {
    if (r <= 80) [1, 2, 3, 5].forEach((c) => input(aj.getCell(r, c)))
    aj.getCell(r, 1).numFmt = 'dd/mm/yyyy'
    aj.getCell(r, 3).alignment = { horizontal: 'center' }
    aj.getCell(r, 4).value = { formula: `IFERROR(IF(OR(A${r}="",B${r}=""),"",(YEAR(A${r})*10000+MONTH(A${r})*100+DAY(A${r}))&"|"&B${r}),"")` }
    aj.getCell(r, 4).font = { color: { argb: 'FFAAAAAA' } }
    aj.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['"T,F"'] }
    aj.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: [`${M}!$B$${R1}:$B$${RN}`] }
  }

  // ================= HORAS SEMANAIS =================
  const hs = wb.addWorksheet('HORAS SEMANAIS', { properties: { tabColor: { argb: YEL } }, views: [{ showGridLines: false, state: 'frozen', xSplit: 2, ySplit: 5 }] })
  hs.columns = [{ width: 26 }, { width: 14 }, ...Array(6).fill({ width: 16 }), { width: 14 }, { width: 14 }]
  hs.mergeCells('A1:J1')
  hs.getCell('A1').value = '[ ESCALA DA OFICINA ]  —  TOTAL DE HORAS SEMANAIS'
  hs.getCell('A1').font = { bold: true, size: 15, color: { argb: YEL } }
  hs.getCell('A1').fill = solid(RED)
  hs.getCell('A1').alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
  hs.getRow(1).height = 26
  hs.getCell('A2').value = 'Mês:'
  hs.getCell('A2').font = { bold: true }
  hs.getCell('B2').value = { formula: `${M}!$G$4` }
  hs.getCell('B2').numFmt = 'mmmm/yyyy'
  hs.getCell('B2').font = { bold: true, color: { argb: RED } }
  hs.getCell('D2').value = 'Limite semanal (alerta):'
  hs.getCell('D2').font = { bold: true }
  hs.getCell('F2').value = { formula: 'CONFIG!$B$19' }
  hs.getCell('A3').value = 'Semanas nas pontas do mês somam só os dias do mês escolhido. Vermelho = acima do limite.'
  hs.getCell('A3').font = { italic: true, color: { argb: 'FF666666' } }
  ;['NOME', 'FUNÇÃO'].forEach((h, i) => {
    hs.mergeCells(4, i + 1, 5, i + 1)
    hs.getCell(4, i + 1).value = h
    head(hs.getCell(4, i + 1), DARK)
  })
  for (let w = 0; w < 6; w++) {
    const c = 3 + w
    hs.getCell(4, c).value = { formula: `IF(${M}!$G$4-WEEKDAY(${M}!$G$4,2)+1+${7 * w}>EOMONTH(${M}!$G$4,0),"",${M}!$G$4-WEEKDAY(${M}!$G$4,2)+1+${7 * w})` }
    hs.getCell(4, c).numFmt = '"Semana de "dd/mm'
    hs.getCell(5, c).value = 'horas'
    head(hs.getCell(4, c))
    head(hs.getCell(5, c))
  }
  ;['TOTAL NO MÊS', 'MÉDIA SEMANAL'].forEach((h, i) => {
    hs.mergeCells(4, 9 + i, 5, 9 + i)
    hs.getCell(4, 9 + i).value = h
    head(hs.getCell(4, 9 + i), DARK)
  })
  for (let k = 0; k < SLOTS; k++) {
    const r = 6 + k
    const mr = R1 + k
    hs.getCell(r, 1).value = { formula: `IF(AND(${M}!$B${mr}<>"",${M}!$D${mr}="SIM"),${M}!$B${mr},"")` }
    hs.getCell(r, 1).font = { bold: true }
    hs.getCell(r, 2).value = { formula: `IF($A${r}="","",${M}!$C${mr})` }
    for (let w = 0; w < 6; w++) {
      const L = letter(3 + w)
      hs.getCell(r, 3 + w).value = {
        formula: `IF(OR($A${r}="",${L}$4=""),"",SUMIFS(${M}!$${G1}$${HELP_HRS}:$${GN}$${HELP_HRS},${M}!$${G1}$${HELP_MON}:$${GN}$${HELP_MON},${L}$4,${M}!$${G1}${mr}:$${GN}${mr},"T"))`,
      }
      hs.getCell(r, 3 + w).numFmt = '0.0'
      hs.getCell(r, 3 + w).alignment = { horizontal: 'center' }
      hs.getCell(r, 3 + w).border = box
    }
    hs.getCell(r, 9).value = { formula: `IF($A${r}="","",SUM(C${r}:H${r}))` }
    hs.getCell(r, 10).value = { formula: `IF($A${r}="","",IF(COUNT(C${r}:H${r})=0,0,AVERAGE(C${r}:H${r})))` }
    ;[9, 10].forEach((c) => {
      hs.getCell(r, c).numFmt = '0.0'
      hs.getCell(r, c).alignment = { horizontal: 'center' }
      hs.getCell(r, c).border = box
    })
  }
  hs.addConditionalFormatting({
    ref: `C6:H${5 + SLOTS}`,
    rules: [{ type: 'expression', priority: 1, formulae: ['AND(ISNUMBER(C6),C6>$F$2)'], style: cf('FFFF8A8A') }],
  })

  // ================= CONFIG =================
  const cfg = wb.addWorksheet('CONFIG', { properties: { tabColor: { argb: YEL } }, views: [{ showGridLines: false }] })
  cfg.columns = [{ width: 28 }, { width: 14 }, { width: 12 }, { width: 12 }, { width: 18 }, { width: 16 }]
  cfg.mergeCells('A1:F1')
  cfg.getCell('A1').value = '[ ESCALA DA OFICINA ]  —  CONFIGURAÇÕES'
  cfg.getCell('A1').font = { bold: true, size: 15, color: { argb: YEL } }
  cfg.getCell('A1').fill = solid(RED)
  cfg.getCell('A1').alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
  cfg.getRow(1).height = 26
  ;['DIA', 'ABERTO?', 'ENTRADA', 'SAÍDA', 'INTERVALO (MIN)', 'HORAS DO DIA'].forEach((h, i) => {
    cfg.getCell(2, i + 1).value = h
    head(cfg.getCell(2, i + 1), DARK)
  })
  const t = (h) => (h * 60) / 1440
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
    cfg.getCell(r, 6).border = box
  })
  cfg.getCell('A11').value = 'FUNÇÕES E COBERTURA MÍNIMA'
  cfg.getCell('A11').font = { bold: true, color: { argb: RED }, size: 12 }
  ;['FUNÇÃO', 'MÍNIMO POR DIA'].forEach((h, i) => {
    cfg.getCell(12, i + 1).value = h
    head(cfg.getCell(12, i + 1), DARK)
  })
  ;[['Mecânico', 4], ['Balconista', 2], [null, null], [null, null]].forEach(([n, m], i) => {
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
  cfg.getCell('A21').value = 'MESES (lista usada no seletor)'
  cfg.getCell('A21').font = { bold: true }
  MONTHS.forEach((m, i) => {
    cfg.getCell(22 + i, 1).value = m
    cfg.getCell(22 + i, 1).font = { color: { argb: 'FF888888' } }
  })

  // ================= COMO USAR =================
  const ins = wb.addWorksheet('COMO USAR', { properties: { tabColor: { argb: YEL } }, views: [{ showGridLines: false }] })
  ins.columns = [{ width: 2 }, { width: 112 }]
  const lines = [
    ['[ ESCALA DA OFICINA ]  —  COMO USAR', 'title'],
    ['', ''],
    ['COMO USAR', 'h'],
    ['1. MENSAL: escolha o ANO e o MÊS (células amarelas). A escala do mês se monta sozinha.', ''],
    ['2. Para incluir alguém, escreva o nome e a função na próxima linha vazia. Para tirar, troque ATIVO? para NÃO (ou apague a linha).', ''],
    ['3. Mantenha a lista agrupada por função (todos os mecânicos juntos, depois os balconistas), pois a ordem define o rodízio.', ''],
    ['4. AJUSTES: para trocar um dia específico, informe data, funcionário e T (trabalha) ou F (folga).', ''],
    ['5. FOLGAS POR PESSOA: escolha o funcionário e o ano para ver os dias de folga dele em todos os meses.', ''],
    ['6. HORAS SEMANAIS: total de horas de cada pessoa em cada semana do mês.', ''],
    ['7. CONFIG: horário de cada dia, cobertura mínima por função e limite de horas semanais.', ''],
    ['', ''],
    ['REGRAS DA ESCALA', 'h'],
    ['• Domingo é folga para todos. Cada pessoa folga mais 1 dia útil por semana, e esse dia avança a cada semana (rodízio).', ''],
    ['• A cobertura por função aparece abaixo do quadro. Vermelho = abaixo do mínimo.', ''],
    ['• Total de horas semanais padrão: 4 dias de 9h + sábado de 6h = 42h (calculado a partir da aba CONFIG).', ''],
    ['', ''],
    ['GUARDAR UM MÊS FECHADO', 'h'],
    ['Se a equipe mudar, os meses antigos mudam junto. Para guardar: clique com o botão direito na aba MENSAL > Duplicar; na cópia, copie o quadro e use Editar > Colar especial > Somente valores.', ''],
    ['', ''],
    ['IMPRIMIR / ENVIAR', 'h'],
    ['Arquivo > Imprimir (paisagem, ajustar à largura) ou Arquivo > Fazer download > PDF.', ''],
  ]
  lines.forEach(([txt, k], i) => {
    const c = ins.getCell(i + 1, 2)
    c.value = txt
    c.alignment = { wrapText: true, vertical: 'top' }
    if (k === 'title') {
      c.font = { bold: true, size: 15, color: { argb: YEL } }
      c.fill = solid(RED)
    }
    if (k === 'h') {
      c.font = { bold: true, color: { argb: 'FF3A2A00' } }
      c.fill = solid(YEL)
    }
  })

  // ordem: MENSAL primeiro
  const order = ['MENSAL', 'FOLGAS POR PESSOA', 'AJUSTES', 'HORAS SEMANAIS', 'CONFIG', 'COMO USAR']
  wb.worksheets.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
  wb.views = [{ activeTab: 0 }]
  return wb
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'Escala-Oficina-Modelo.xlsx')
  await buildModelo().xlsx.writeFile(out)
  console.log('Planilha gerada:', out)
}
