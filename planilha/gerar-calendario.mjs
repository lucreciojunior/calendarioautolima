// Gera "Escala-Calendario-Oficina.xlsx": o mês em formato de calendário (semanas × seg–dom), dinâmico e simples.
// A escala gira por SEMANA DO CALENDÁRIO (segunda a sábado): cada pessoa folga 1 dia útil por semana.
// A data da 1ª folga define o lugar da pessoa no rodízio; antes dela, a pessoa trabalha.
// De uma semana para a outra o dia muda, e cada função anda em um PASSO diferente (4, 3, 2...), assim
// pessoas de funções diferentes não folgam sempre juntas e as da mesma função nunca caem no mesmo dia.
// Abas visíveis: CALENDÁRIO, EQUIPE, AJUSTES. As contas ficam na aba oculta BASE.
// Só usa fórmulas compatíveis com Google Sheets. Uso: npm run calendario
import ExcelJS from 'exceljs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const RED = 'FFD62828'
const DARK = 'FF9B1C1C'
const YEL = 'FFFFC72C'
const CREAM = 'FFFFF3C4'
const WHITE = 'FFFFFFFF'
const CAL = "'CALENDÁRIO'"
const SLOTS = 40
const DAYS = 31

// EQUIPE
const E1 = 5 // primeira linha de funcionário
const EN = E1 + SLOTS - 1 // 44
const START = 'EQUIPE!$I$21' // data de início da escala
const OPEN_RNG = 'EQUIPE!$I$5:$I$11' // aberto? (seg..dom)
const HRS_RNG = 'EQUIPE!$M$5:$M$11' // horas do dia (seg..dom)
// BASE (linhas)
const B_DATE = 1, B_WD = 2, B_HRS = 4
const B_ST = 6 // status (T/F): 6..45
const B_OFFN = 47 // nomes de quem folga: 47..86
const B_OFFD = 88 // número do dia da folga: 88..127
const B_ROLE = 129 // contagem por função: 129..132
const B_TOT = 133
const B_ALERT = 134
const B_OPEN = 135
const B_PRE = 136 // 1 = dia antes do início da escala
const B_K = 137 // número da semana (seg–dom) desde a semana do início
const B_S = 138 // posição (slot) do dia dentro da semana
const B_MONTHS = 140 // lista de meses: 140..151
const B_CAND = 160 // candidatos a folga por dia da semana (seg..dom)
const B_CUM = 161
const B_SLOT = 162
const NC = 'BASE!$D$163' // quantidade de dias candidatos no ciclo
const D0 = 4 // coluna do dia 1 na BASE (D)
/** número da semana (seg–dom) da data `d`, contado a partir da semana do início */
const WEEK = (d) => `INT(((${d}-WEEKDAY(${d},2)+1)-(${START}-WEEKDAY(${START},2)+1))/7)`

const letter = (n) => {
  let s = ''
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}
const BD1 = letter(D0)
const BDN = letter(D0 + DAYS - 1)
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
const banner = (ws, ref, text) => {
  ws.mergeCells(ref)
  const c = ws.getCell(ref.split(':')[0])
  c.value = text
  c.font = { bold: true, size: 15, color: { argb: YEL } }
  c.fill = solid(RED)
  c.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
}
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d))

// Equipe da oficina: nome, função e data da 1ª folga (a partir do início da escala em 16/12/2026)
// 1ª folga no rodízio semanal = semana de 21/12/2026. A semana de 16 a 18/12 (transição) vai na aba AJUSTES.
export const EQUIPE_PADRAO = [
  ['Alisson', 'Mecânico', utc(2026, 12, 22)],
  ['Douglas', 'Mecânico', utc(2026, 12, 21)],
  ['Gleybson', 'Mecânico', utc(2026, 12, 25)],
  ['Genildo', 'Mecânico', utc(2026, 12, 23)],
  ['João', 'Mecânico', utc(2026, 12, 24)],
  ['Marcos Vinicius', 'Alinhador', utc(2026, 12, 23)],
  ['Armando', 'Atendente', utc(2026, 12, 25)],
  ['Geraldo', 'Atendente', utc(2026, 12, 21)],
  ['Thiago', 'Atendente', utc(2026, 12, 22)],
]
export const AJUSTES_PADRAO = [
  [utc(2026, 12, 16), 'João', 'F', 'Semana de transição'],
  [utc(2026, 12, 16), 'Armando', 'F', 'Semana de transição'],
  [utc(2026, 12, 17), 'Gleybson', 'F', 'Semana de transição'],
  [utc(2026, 12, 18), 'Genildo', 'F', 'Semana de transição'],
  [utc(2026, 12, 18), 'Marcos Vinicius', 'F', 'Semana de transição'],
  [utc(2026, 12, 18), 'Thiago', 'F', 'Semana de transição'],
]
export const ROLES_PADRAO = [['Mecânico', 4], ['Atendente', 2], ['Alinhador', 0]]
export const INICIO_PADRAO = utc(2026, 12, 16)

export function buildCalendario({ team = EQUIPE_PADRAO, roles = ROLES_PADRAO, inicio = INICIO_PADRAO, ajustes = AJUSTES_PADRAO } = {}) {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Auto Lima Calendário'
  const cal = wb.addWorksheet('CALENDÁRIO', { properties: { tabColor: { argb: RED } }, views: [{ showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1 } })
  const eq = wb.addWorksheet('EQUIPE', { properties: { tabColor: { argb: YEL } }, views: [{ showGridLines: false, state: 'frozen', ySplit: 4 }] })
  const aj = wb.addWorksheet('AJUSTES', { properties: { tabColor: { argb: YEL } }, views: [{ showGridLines: false, state: 'frozen', ySplit: 1 }] })
  const bs = wb.addWorksheet('BASE', { state: 'hidden' })

  // =============== EQUIPE ===============
  eq.columns = [{ width: 28 }, { width: 16 }, { width: 10 }, { width: 16 }, { width: 11 }, { width: 18 }, { width: 3 }, { width: 24 }, { width: 14 }, { width: 11 }, { width: 11 }, { width: 16 }, { width: 14 }]
  banner(eq, 'A2:M2', '[ AUTO LIMA CALENDÁRIO ]  —  EQUIPE E HORÁRIOS')
  eq.getRow(2).height = 28
  eq.mergeCells('A3:M3')
  eq.getCell('A3').value = 'Células amarelas são para editar. Para tirar alguém: ATIVO? = NÃO. 1ª FOLGA = primeiro dia de folga no rodízio (antes dele a pessoa trabalha). Quem entrar depois: escolha um dia da semana em que ninguém da mesma função folga (a POSIÇÃO fica vermelha se repetir).'
  eq.getCell('A3').font = { italic: true, color: { argb: 'FF666666' } }
  ;['NOME', 'FUNÇÃO', 'ATIVO?', '1ª FOLGA (DATA)', 'POSIÇÃO NO RODÍZIO', 'TOTAL DE HORAS SEMANAIS'].forEach((h, i) => {
    eq.getCell(4, 1 + i).value = h
    head(eq.getCell(4, 1 + i), DARK)
  })
  eq.getRow(4).height = 44
  for (let r = E1; r <= EN; r++) {
    const t = team[r - E1]
    eq.getCell(r, 1).value = t ? t[0] : null
    eq.getCell(r, 2).value = t ? t[1] : null
    eq.getCell(r, 3).value = t ? 'SIM' : null
    eq.getCell(r, 4).value = t ? t[2] : null
    ;[1, 2, 3, 4].forEach((c) => input(eq.getCell(r, c)))
    eq.getCell(r, 1).font = { bold: true }
    eq.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: ['$H$15:$H$18'] }
    eq.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['"SIM,NÃO"'] }
    eq.getCell(r, 3).alignment = { horizontal: 'center' }
    eq.getCell(r, 4).numFmt = 'dd/mm/yyyy'
    eq.getCell(r, 4).alignment = { horizontal: 'center' }
    // posição no rodízio: calculada a partir da data da 1ª folga (ou pela ordem da lista se estiver vazia)
    const rank = `MOD(COUNTIFS($C$${E1}:C${r},"SIM",$A$${E1}:A${r},"<>")-1,${NC})`
    const step = `IFERROR(INDEX($J$15:$J$18,MATCH($B${r},$H$15:$H$18,0)),1)`
    eq.getCell(r, 5).value = {
      formula:
        `IF(AND(A${r}<>"",C${r}="SIM"),IF(D${r}="",${rank},IFERROR(MOD(INDEX(BASE!$${BD1}$${B_SLOT}:$J$${B_SLOT},WEEKDAY(D${r},2))-${step}*${WEEK(`D${r}`)},${NC}),${rank})),"")`,
    }
    eq.getCell(r, 5).alignment = { horizontal: 'center' }
    eq.getCell(r, 5).font = { color: { argb: 'FF888888' } }
    eq.getCell(r, 6).value = {
      formula: `IF(E${r}="","",SUM($M$5:$M$10)-IF(COUNTIF($I$5:$I$9,"SIM")=0,0,SUMIF($I$5:$I$9,"SIM",$M$5:$M$9)/COUNTIF($I$5:$I$9,"SIM")))`,
    }
    eq.getCell(r, 6).numFmt = '0.0"h"'
    eq.getCell(r, 6).alignment = { horizontal: 'center' }
    eq.getCell(r, 6).border = box
  }
  eq.addConditionalFormatting({
    ref: `E${E1}:E${EN}`,
    rules: [{ type: 'expression', priority: 1, formulae: [`AND(E${E1}<>"",COUNTIFS($B$${E1}:$B$${EN},$B${E1},$E$${E1}:$E$${EN},E${E1},$C$${E1}:$C$${EN},"SIM")>1)`], style: cf('FFFF8A8A', { bold: true, color: { argb: 'FF7A0000' } }) }],
  })
  ;['DIA', 'ABERTO?', 'ENTRADA', 'SAÍDA', 'INTERVALO (MIN)', 'HORAS DO DIA'].forEach((h, i) => {
    eq.getCell(4, 8 + i).value = h
    head(eq.getCell(4, 8 + i), DARK)
  })
  const t = (h) => (h * 60) / 1440
  ;[
    ['Segunda', 'SIM', t(8), t(18), 60],
    ['Terça', 'SIM', t(8), t(18), 60],
    ['Quarta', 'SIM', t(8), t(18), 60],
    ['Quinta', 'SIM', t(8), t(18), 60],
    ['Sexta', 'SIM', t(8), t(18), 60],
    ['Sábado', 'SIM', t(8), t(14), 0],
    ['Domingo', 'NÃO', t(8), t(18), 0],
  ].forEach((d, i) => {
    const r = 5 + i
    eq.getCell(r, 8).value = d[0]
    eq.getCell(r, 8).font = { bold: true }
    for (let c = 2; c <= 5; c++) {
      eq.getCell(r, 8 + c - 1).value = d[c - 1]
      input(eq.getCell(r, 8 + c - 1))
      eq.getCell(r, 8 + c - 1).alignment = { horizontal: 'center' }
    }
    eq.getCell(r, 10).numFmt = 'hh:mm'
    eq.getCell(r, 11).numFmt = 'hh:mm'
    eq.getCell(r, 9).dataValidation = { type: 'list', allowBlank: false, formulae: ['"SIM,NÃO"'] }
    eq.getCell(r, 13).value = { formula: `IF(I${r}="SIM",ROUND(MAX(0,(K${r}-J${r})*24-L${r}/60),2),0)` }
    eq.getCell(r, 13).numFmt = '0.0'
    eq.getCell(r, 13).alignment = { horizontal: 'center' }
    eq.getCell(r, 13).border = box
  })
  eq.getCell('H13').value = 'MÍNIMO DE PESSOAS POR DIA'
  eq.getCell('H13').font = { bold: true, color: { argb: RED } }
  ;['FUNÇÃO', 'MÍNIMO', 'PASSO'].forEach((h, i) => {
    eq.getCell(14, 8 + i).value = h
    head(eq.getCell(14, 8 + i), DARK)
  })
  eq.getRow(14).height = 20
  const rolesPad = [...roles, ...Array(4).fill([null, null])].slice(0, 4)
  rolesPad.forEach(([n, m], i) => {
    eq.getCell(15 + i, 8).value = n
    eq.getCell(15 + i, 9).value = m
    input(eq.getCell(15 + i, 8))
    input(eq.getCell(15 + i, 9))
    eq.getCell(15 + i, 9).alignment = { horizontal: 'center' }
    // passo do rodízio da função (automático): n-1, n-2, ..., 2 conforme a ordem da lista
    eq.getCell(15 + i, 10).value = { formula: `IF($H${15 + i}="","",IF(${NC}<=2,1,${NC}-1-MOD(${i},MAX(1,${NC}-2))))` }
    eq.getCell(15 + i, 10).alignment = { horizontal: 'center' }
    eq.getCell(15 + i, 10).font = { color: { argb: 'FF888888' } }
    eq.getCell(15 + i, 10).border = box
  })
  eq.mergeCells('H19:M20')
  eq.getCell('H19').value = 'Mínimo 0 = sem alerta (função com 1 pessoa). PASSO = quantos dias úteis a folga anda de uma semana para a outra; é automático e muda de uma função para outra, por isso as mesmas pessoas não folgam sempre juntas. A ordem desta lista define o passo.'
  eq.getCell('H19').alignment = { wrapText: true, vertical: 'top' }
  eq.getCell('H19').font = { italic: true, size: 9, color: { argb: 'FF666666' } }
  eq.getCell('H21').value = 'INÍCIO DA ESCALA'
  eq.getCell('H21').font = { bold: true, color: { argb: RED } }
  eq.getCell('I21').value = inicio
  eq.getCell('I21').numFmt = 'dd/mm/yyyy'
  eq.getCell('I21').alignment = { horizontal: 'center' }
  input(eq.getCell('I21'))
  eq.getCell('I21').dataValidation = { type: 'date', operator: 'greaterThan', formulae: [new Date(Date.UTC(2000, 0, 1))], showErrorMessage: true, errorTitle: 'Data inválida', error: 'Digite uma data (dd/mm/aaaa).' }
  eq.mergeCells('H22:M23')
  eq.getCell('H22').value = 'A escala gira por semana (segunda a sábado): cada pessoa folga 1 dia útil por semana e o dia muda de uma semana para a outra. Domingo é sempre folga e sábado todos trabalham. Dias antes do início ficam em branco. A semana de 16 a 18/12 está na aba AJUSTES.'
  eq.getCell('H22').alignment = { wrapText: true, vertical: 'top' }
  eq.getCell('H22').font = { italic: true, size: 9, color: { argb: 'FF666666' } }

  // =============== AJUSTES ===============
  aj.columns = [{ width: 14 }, { width: 28 }, { width: 16 }, { width: 18 }, { width: 44 }]
  ;['DATA', 'FUNCIONÁRIO', 'SITUAÇÃO (T/F)', 'CHAVE (AUTO)', 'OBSERVAÇÃO'].forEach((h, i) => {
    aj.getCell(1, i + 1).value = h
    head(aj.getCell(1, i + 1), DARK)
  })
  ajustes.forEach(([d, nome, st, obs], i) => {
    aj.getCell(2 + i, 1).value = d
    aj.getCell(2 + i, 2).value = nome
    aj.getCell(2 + i, 3).value = st
    aj.getCell(2 + i, 5).value = obs
  })
  for (let r = 2; r <= 500; r++) {
    if (r <= 80) [1, 2, 3, 5].forEach((c) => input(aj.getCell(r, c)))
    aj.getCell(r, 1).numFmt = 'dd/mm/yyyy'
    aj.getCell(r, 3).alignment = { horizontal: 'center' }
    aj.getCell(r, 4).value = { formula: `IFERROR(IF(OR(A${r}="",B${r}=""),"",(YEAR(A${r})*10000+MONTH(A${r})*100+DAY(A${r}))&"|"&B${r}),"")` }
    aj.getCell(r, 4).font = { color: { argb: 'FFAAAAAA' } }
    aj.getCell(r, 3).dataValidation = { type: 'list', allowBlank: true, formulae: ['"T,F"'] }
    aj.getCell(r, 2).dataValidation = { type: 'list', allowBlank: true, formulae: [`EQUIPE!$A$${E1}:$A$${EN}`] }
  }

  // =============== BASE (oculta) ===============
  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
  MONTHS.forEach((m, i) => (bs.getCell(B_MONTHS + i, 1).value = m))
  bs.getCell(B_DATE, 1).value = 'datas'
  bs.getCell(B_WD, 1).value = 'dia da semana (1=seg … 7=dom)'
  bs.getCell(B_HRS, 1).value = 'horas do dia'
  bs.getCell(B_ROLE - 1, 1).value = 'trabalhando por função'
  bs.getCell(B_TOT, 1).value = 'total trabalhando'
  bs.getCell(B_ALERT, 1).value = 'alerta de cobertura'
  bs.getCell(B_OPEN, 1).value = 'oficina aberta (e escala iniciada)'
  bs.getCell(B_PRE, 1).value = 'antes do início'
  bs.getCell(B_K, 1).value = 'semana desde o início'
  bs.getCell(B_S, 1).value = 'posição do dia na semana'
  // candidatos a folga dentro de um ciclo de 7 dias a partir do início
  bs.getCell(B_CAND, 1).value = 'candidato a folga (seg..dom)'
  bs.getCell(B_CUM, 1).value = 'candidatos anteriores'
  bs.getCell(B_SLOT, 1).value = 'posição (slot)'
  bs.getCell(B_SLOT + 1, 1).value = 'dias candidatos no ciclo'
  for (let j = 0; j < 7; j++) {
    const c = D0 + j
    const L = letter(c)
    bs.getCell(B_CAND, c).value = j < 5 ? { formula: `IF(INDEX(${OPEN_RNG},${j + 1})="SIM",1,0)` } : 0
    bs.getCell(B_CUM, c).value = j === 0 ? 0 : { formula: `${letter(c - 1)}${B_CUM}+${letter(c - 1)}${B_CAND}` }
    bs.getCell(B_SLOT, c).value = { formula: `IF(${L}${B_CAND}=1,${L}${B_CUM},"")` }
  }
  bs.getCell(B_SLOT + 1, D0).value = { formula: `SUM(${BD1}${B_CAND}:J${B_CAND})` }
  for (let n = 1; n <= DAYS; n++) {
    const c = D0 + n - 1
    const L = letter(c)
    bs.getCell(B_DATE, c).value = { formula: `IF(DAY(EOMONTH(${CAL}!$B$6,0))>=${n},DATE(YEAR(${CAL}!$B$6),MONTH(${CAL}!$B$6),${n}),"")` }
    bs.getCell(B_WD, c).value = { formula: `IF(${L}$${B_DATE}="",0,WEEKDAY(${L}$${B_DATE},2))` }
    bs.getCell(B_HRS, c).value = { formula: `IF(${L}$${B_DATE}="",0,INDEX(${HRS_RNG},${L}$${B_WD}))` }
    bs.getCell(B_PRE, c).value = { formula: `IF(${L}$${B_DATE}="",0,IF(${L}$${B_DATE}<${START},1,0))` }
    bs.getCell(B_OPEN, c).value = { formula: `IF(${L}$${B_DATE}="",0,IF(${L}$${B_PRE}=1,0,IF(AND(${L}$${B_WD}<7,INDEX(${OPEN_RNG},${L}$${B_WD})="SIM"),1,0)))` }
    bs.getCell(B_K, c).value = { formula: `IF(${L}$${B_DATE}="","",${WEEK(`${L}$${B_DATE}`)})` }
    bs.getCell(B_S, c).value = { formula: `IF(${L}$${B_DATE}="","",IFERROR(INDEX($${BD1}$${B_SLOT}:$J$${B_SLOT},${L}$${B_WD}),""))` }
    for (let k = 0; k < 4; k++) {
      bs.getCell(B_ROLE + k, c).value = {
        formula: `IF(OR(${L}$${B_DATE}="",EQUIPE!$H$${15 + k}=""),"",COUNTIFS($B$${B_ST}:$B$${B_ST + SLOTS - 1},EQUIPE!$H$${15 + k},${L}$${B_ST}:${L}$${B_ST + SLOTS - 1},"T"))`,
      }
    }
    bs.getCell(B_TOT, c).value = { formula: `IF(${L}$${B_DATE}="","",COUNTIF(${L}$${B_ST}:${L}$${B_ST + SLOTS - 1},"T"))` }
    const chk = [0, 1, 2, 3].map((k) => `AND(${L}${B_ROLE + k}<>"",${L}${B_ROLE + k}<EQUIPE!$I$${15 + k})`).join(',')
    bs.getCell(B_ALERT, c).value = { formula: `IF(${L}$${B_OPEN}=1,IF(OR(${chk}),1,0),0)` }
  }
  for (let i = 0; i < SLOTS; i++) {
    const r = B_ST + i
    const e = E1 + i
    bs.getCell(r, 1).value = { formula: `IF(AND(EQUIPE!$A${e}<>"",EQUIPE!$C${e}="SIM"),EQUIPE!$A${e},"")` }
    bs.getCell(r, 2).value = { formula: `IF($A${r}="","",EQUIPE!$B${e})` }
    bs.getCell(r, 3).value = { formula: `IF($A${r}="","",EQUIPE!$E${e})` }
    bs.getCell(r, D0 + DAYS).value = { formula: `IF($A${r}="","",IFERROR(INDEX(EQUIPE!$J$15:$J$18,MATCH($B${r},EQUIPE!$H$15:$H$18,0)),1))` }
    bs.getCell(r, D0 + DAYS + 1).value = {
      formula: `IF(OR($A${r}="",EQUIPE!$D${e}=""),0,IFERROR(IF(INDEX($${BD1}$${B_SLOT}:$J$${B_SLOT},WEEKDAY(EQUIPE!$D${e},2))="",0,${WEEK(`EQUIPE!$D${e}`)}),0))`,
    }
    for (let n = 1; n <= DAYS; n++) {
      const c = D0 + n - 1
      const L = letter(c)
      const key = `(YEAR(${L}$${B_DATE})*10000+MONTH(${L}$${B_DATE})*100+DAY(${L}$${B_DATE}))&"|"&$A${r}`
      const ov = `IFERROR(INDEX(AJUSTES!$C$2:$C$500,MATCH(${key},AJUSTES!$D$2:$D$500,0)),"")`
      bs.getCell(r, c).value = {
        formula:
          `IF(OR(${L}$${B_DATE}="",$A${r}="",${L}$${B_PRE}=1),"",IF(${L}$${B_OPEN}=0,"F",` +
          `IF(${ov}<>"",UPPER(${ov}),IF(AND(${L}$${B_S}<>"",${L}$${B_K}>=$${letter(D0 + DAYS + 1)}${r},MOD($C${r}+$${letter(D0 + DAYS)}${r}*${L}$${B_K},${NC})=${L}$${B_S}),"F","T"))))`,
      }
      bs.getCell(B_OFFN + i, c).value = { formula: `IF(AND(${L}${r}="F",${L}$${B_WD}>0,${L}$${B_WD}<7),$A${r},"")` }
      bs.getCell(B_OFFD + i, c).value = { formula: `IF(AND(${L}${r}="F",${L}$${B_WD}>0,${L}$${B_WD}<7),${n},"")` }
    }
  }

  // =============== CALENDÁRIO ===============
  cal.getColumn(1).width = 1.7
  for (let c = 2; c <= 8; c++) cal.getColumn(c).width = 22
  for (let c = 11; c <= 25; c++) cal.getColumn(c).hidden = true
  banner(cal, 'B2:H2', '[ AUTO LIMA CALENDÁRIO ]  —  CALENDÁRIO DO MÊS')
  cal.getRow(2).height = 30
  cal.mergeCells('B3:H3')
  cal.getCell('B3').value = 'Escolha o ano e o mês. Cada dia mostra quantos trabalham e quem está de FOLGA. Equipe, 1ª folga e início da escala: aba EQUIPE. Trocar um dia: aba AJUSTES.'
  cal.getCell('B3').font = { italic: true, color: { argb: 'FF666666' } }
  cal.getCell('B4').value = 'ANO ►'
  cal.getCell('D4').value = 'MÊS ►'
  ;['B4', 'D4'].forEach((a) => {
    cal.getCell(a).font = { bold: true }
    cal.getCell(a).alignment = { horizontal: 'right', vertical: 'middle' }
  })
  cal.getCell('C4').value = { formula: 'YEAR(TODAY())' }
  cal.getCell('E4').value = { formula: `INDEX(BASE!$A$${B_MONTHS}:$A$${B_MONTHS + 11},MONTH(TODAY()))` }
  ;['C4', 'E4'].forEach((a) => {
    input(cal.getCell(a))
    cal.getCell(a).font = { bold: true, size: 12 }
    cal.getCell(a).alignment = { horizontal: 'center', vertical: 'middle' }
  })
  cal.getRow(4).height = 24
  cal.getCell('C4').dataValidation = { type: 'whole', operator: 'between', formulae: [2000, 2100], showErrorMessage: true, errorTitle: 'Ano inválido', error: 'Digite um ano entre 2000 e 2100.' }
  cal.getCell('E4').dataValidation = { type: 'list', allowBlank: false, formulae: [`BASE!$A$${B_MONTHS}:$A$${B_MONTHS + 11}`] }
  ;[['F4', 'Hoje', 'FFFFC72C', 'FF3A2A00'], ['G4', '⚠ Falta gente', 'FFFFC9C9', 'FFB11C1C'], ['H4', 'Sáb / Dom', 'FFD6E6FA', 'FF1D4ED8']].forEach(([a, txt, bg, fg]) => {
    cal.getCell(a).value = txt
    cal.getCell(a).fill = solid(bg)
    cal.getCell(a).font = { bold: true, color: { argb: fg } }
    cal.getCell(a).alignment = { horizontal: 'center', vertical: 'middle' }
  })

  cal.mergeCells('B6:H6')
  cal.getCell('B6').value = { formula: `DATE($C$4,MATCH($E$4,BASE!$A$${B_MONTHS}:$A$${B_MONTHS + 11},0),1)` }
  cal.getCell('B6').numFmt = 'mmmm "de" yyyy'
  cal.getCell('B6').font = { bold: true, size: 22, color: { argb: RED } }
  cal.getCell('B6').alignment = { horizontal: 'center', vertical: 'middle' }
  cal.getRow(6).height = 36
  ;['SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO', 'DOMINGO'].forEach((d, i) => {
    cal.getCell(7, 2 + i).value = d
    head(cal.getCell(7, 2 + i), i === 5 ? 'FF2563EB' : i === 6 ? 'FF6B7280' : RED)
  })
  cal.getRow(7).height = 22

  const W0 = 8
  const idx = (row, n) => `INDEX(BASE!$${BD1}$${row}:$${BDN}$${row},${n})`
  for (let w = 0; w < 6; w++) {
    const hr = W0 + 2 * w
    const cr = hr + 1
    cal.getRow(hr).height = 22
    cal.getRow(cr).height = 62
    for (let d = 1; d <= 7; d++) {
      const c = 1 + d // B..H
      const H = letter(c + 9) // número do dia (auxiliar K..Q)
      const S = letter(c + 17) // texto das folgas (auxiliar S..Y)
      const n = `${H}${hr}`
      const k = w * 7 + d
      cal.getCell(hr, c + 9).value = {
        formula: `IF(AND(${k}-(WEEKDAY($B$6,2)-1)>=1,${k}-(WEEKDAY($B$6,2)-1)<=DAY(EOMONTH($B$6,0))),${k}-(WEEKDAY($B$6,2)-1),"")`,
      }
      cal.getCell(cr, c + 17).value = {
        formula: `IF(${n}="","",_xlfn.TEXTJOIN(CHAR(10),TRUE,INDEX(BASE!$${BD1}$${B_OFFN}:$${BDN}$${B_OFFN + SLOTS - 1},0,${n})))`,
      }
      cal.getCell(hr, c).value = {
        formula: `IF(${n}="","",${n}&IF(${idx(B_OPEN, n)}=1,"   ·   "&${idx(B_TOT, n)}&" trabalham"&IF(${idx(B_ALERT, n)}=1,"  ⚠",""),""))`,
      }
      cal.getCell(cr, c).value = {
        formula:
          `IF(${n}="","",IF(${idx(B_PRE, n)}=1,"antes do início",IF(${idx(B_OPEN, n)}=1,` +
          `"FOLGA: "&IF(${S}${cr}="","ninguém",CHAR(10)&${S}${cr}),"Folga geral")))`,
      }
      cal.getCell(hr, c).font = { bold: true, size: 11 }
      cal.getCell(hr, c).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }
      cal.getCell(cr, c).font = { bold: true, size: 10, color: { argb: 'FFB11C1C' } }
      cal.getCell(cr, c).alignment = { horizontal: 'left', vertical: 'top', wrapText: true, indent: 1 }
      cal.getCell(hr, c).border = { top: thin, left: thin, right: thin }
      cal.getCell(cr, c).border = { bottom: thin, left: thin, right: thin }
    }
    cal.addConditionalFormatting({
      ref: `B${hr}:H${hr}`,
      rules: [
        { type: 'expression', priority: 1 + w * 12, formulae: [`AND(K${hr}<>"",DATE(YEAR($B$6),MONTH($B$6),K${hr})=TODAY())`], style: cf('FFFFC72C', { bold: true, color: { argb: 'FF3A2A00' } }) },
        { type: 'expression', priority: 2 + w * 12, formulae: [`AND(K${hr}<>"",B${cr}="antes do início")`], style: cf('FFE6E6E6', { color: { argb: 'FF999999' } }) },
        { type: 'expression', priority: 3 + w * 12, formulae: [`AND(K${hr}<>"",ISNUMBER(SEARCH("⚠",B${hr})))`], style: cf('FFFFC9C9', { color: { argb: 'FFB11C1C' } }) },
        { type: 'expression', priority: 4 + w * 12, formulae: [`AND(K${hr}<>"",COLUMN(B${hr})=7)`], style: cf('FFD6E6FA', { color: { argb: 'FF1D4ED8' } }) },
        { type: 'expression', priority: 5 + w * 12, formulae: [`AND(K${hr}<>"",COLUMN(B${hr})=8)`], style: cf('FFE3E3E8', { color: { argb: 'FF555560' } }) },
        { type: 'expression', priority: 6 + w * 12, formulae: [`K${hr}<>""`], style: cf('FFFFF3C4') },
      ],
    })
    cal.addConditionalFormatting({
      ref: `B${cr}:H${cr}`,
      rules: [
        { type: 'expression', priority: 7 + w * 12, formulae: [`AND(K${hr}<>"",B${cr}="antes do início")`], style: cf('FFF4F4F4', { color: { argb: 'FF999999' } }) },
        { type: 'expression', priority: 8 + w * 12, formulae: [`AND(K${hr}<>"",ISNUMBER(SEARCH("⚠",B${hr})))`], style: cf('FFFFE4E4') },
        { type: 'expression', priority: 9 + w * 12, formulae: [`AND(K${hr}<>"",COLUMN(B${cr})=7)`], style: cf('FFEAF1FC') },
        { type: 'expression', priority: 10 + w * 12, formulae: [`AND(K${hr}<>"",COLUMN(B${cr})=8)`], style: cf('FFF1F1F4', { color: { argb: 'FF666670' } }) },
        { type: 'expression', priority: 11 + w * 12, formulae: [`K${hr}<>""`], style: cf('FFFFFFFF') },
      ],
    })
  }

  // resumo por pessoa
  const SR = 22
  const S1 = SR + 1
  banner(cal, `B${SR - 1}:H${SR - 1}`, 'RESUMO DO MÊS POR PESSOA  (use o filtro da coluna NOME para ver uma pessoa)')
  ;['NOME', 'FUNÇÃO', 'Nº DE FOLGAS', 'DIAS DE FOLGA (SEG–SÁB)', 'DIAS TRABALHADOS', 'HORAS NO MÊS', 'HORAS POR SEMANA'].forEach((h, i) => {
    cal.getCell(SR, 2 + i).value = h
    head(cal.getCell(SR, 2 + i), DARK)
  })
  cal.getRow(SR).height = 32
  for (let i = 0; i < SLOTS; i++) {
    const r = S1 + i
    const bn = B_ST + i
    cal.getCell(r, 2).value = { formula: `BASE!$A${bn}` }
    cal.getCell(r, 2).font = { bold: true }
    cal.getCell(r, 3).value = { formula: `IF($B${r}="","",BASE!$B${bn})` }
    cal.getCell(r, 4).value = { formula: `IF($B${r}="","",COUNT(BASE!$${BD1}${B_OFFD + i}:$${BDN}${B_OFFD + i}))` }
    cal.getCell(r, 5).value = { formula: `IF($B${r}="","",_xlfn.TEXTJOIN(", ",TRUE,BASE!$${BD1}${B_OFFD + i}:$${BDN}${B_OFFD + i}))` }
    cal.getCell(r, 6).value = { formula: `IF($B${r}="","",COUNTIF(BASE!$${BD1}${bn}:$${BDN}${bn},"T"))` }
    cal.getCell(r, 7).value = { formula: `IF($B${r}="","",SUMIF(BASE!$${BD1}${bn}:$${BDN}${bn},"T",BASE!$${BD1}$${B_HRS}:$${BDN}$${B_HRS}))` }
    cal.getCell(r, 7).numFmt = '0.0"h"'
    cal.getCell(r, 8).value = { formula: `IF($B${r}="","",EQUIPE!$F${E1 + i})` }
    cal.getCell(r, 8).numFmt = '0.0"h"'
    for (let c = 2; c <= 8; c++) {
      cal.getCell(r, c).border = box
      if (c > 2) cal.getCell(r, c).alignment = { horizontal: 'center' }
    }
    cal.getCell(r, 5).font = { bold: true, color: { argb: 'FFB11C1C' } }
  }
  cal.autoFilter = `B${SR}:H${S1 + SLOTS - 1}`

  wb.views = [{ activeTab: 0 }]
  return wb
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'Escala-Calendario-Oficina.xlsx')
  await buildCalendario().xlsx.writeFile(out)
  console.log('Planilha gerada:', out)
}
