/**
 * Cálculo do BDI — fórmula do Acórdão TCU 2.622/2013:
 *
 *   BDI = [ (1 + AC + S + R + G) × (1 + DF) × (1 + L) / (1 − I) ] − 1
 *
 * I = PIS + COFINS + ISS efetivo + CPRB (se desonerado) + outros tributos
 * sobre a receita. IRPJ e CSLL não podem compor o BDI (Súmula TCU 254),
 * nem a administração local (deve estar no custo direto).
 */
import { arred, cprbEfetiva, desoneracaoDisponivel, type EtapaReoneracao, CRONOGRAMA_LEI_14973_2024, ALIQUOTA_CPRB_CONSTRUCAO } from './desoneracao';
import type { ComponenteChave, Faixa, ReferenciaTCU } from './referencias';
import { ROTULOS_COMPONENTES } from './referencias';

export type RegimePrevidenciario = 'onerado' | 'desonerado';
export type RegimePisCofins = 'presumido' | 'real' | 'personalizado';

export interface OutroTributo {
  id: string;
  nome: string;
  aliquota: number; // %
}

export interface ParametrosBDI {
  // componentes (%)
  ac: number;
  s: number;
  g: number;
  r: number;
  df: number;
  l: number;
  // tributos (%)
  regimePisCofins: RegimePisCofins;
  pis: number;
  cofins: number;
  issAliquota: number; // alíquota municipal (2% a 5%)
  issBase: number; // % do faturamento sujeito ao ISS (base de cálculo)
  regimePrevidenciario: RegimePrevidenciario;
  anoReferencia: number;
  /** alíquota cheia da CPRB (padrão 4,5%) */
  cprbAliquotaCheia: number;
  /** quando definido, sobrescreve a CPRB calculada pelo cronograma */
  cprbManual?: number | null;
  outros: OutroTributo[];
}

export const PIS_COFINS_PRESETS: Record<Exclude<RegimePisCofins, 'personalizado'>, { pis: number; cofins: number; rotulo: string }> = {
  presumido: { pis: 0.65, cofins: 3.0, rotulo: 'Lucro Presumido (cumulativo)' },
  real: { pis: 1.65, cofins: 7.6, rotulo: 'Lucro Real (não cumulativo — use a alíquota efetiva)' },
};

export function parametrosPadrao(ano = new Date().getFullYear()): ParametrosBDI {
  return {
    ac: 4.0,
    s: 0.4,
    g: 0.4,
    r: 1.27,
    df: 1.23,
    l: 7.4,
    regimePisCofins: 'presumido',
    pis: 0.65,
    cofins: 3.0,
    issAliquota: 5,
    issBase: 50,
    regimePrevidenciario: 'onerado',
    anoReferencia: ano,
    cprbAliquotaCheia: ALIQUOTA_CPRB_CONSTRUCAO,
    cprbManual: null,
    outros: [],
  };
}

export interface ResultadoBDI {
  bdi: number; // %
  issEfetivo: number; // %
  cprb: number; // % aplicada (0 se onerado)
  tributos: number; // I total (%)
  tributosDetalhe: { nome: string; aliquota: number }[];
  fatorAdm: number; // 1 + AC + S + R + G
  fatorDf: number;
  fatorL: number;
  divisor: number; // 1 − I
  valido: boolean;
  erro?: string;
}

export function cprbAplicavel(p: ParametrosBDI, cronograma: EtapaReoneracao[] = CRONOGRAMA_LEI_14973_2024): number {
  if (p.regimePrevidenciario !== 'desonerado') {return 0;}
  if (p.cprbManual !== null && p.cprbManual !== undefined && Number.isFinite(p.cprbManual)) {return p.cprbManual;}
  return cprbEfetiva(p.anoReferencia, p.cprbAliquotaCheia, cronograma);
}

export function formulaBDI(c: { ac: number; s: number; g: number; r: number; df: number; l: number }, tributos: number): number {
  const d = (x: number) => x / 100;
  const divisor = 1 - d(tributos);
  if (divisor <= 0) {return NaN;}
  return ((((1 + d(c.ac) + d(c.s) + d(c.r) + d(c.g)) * (1 + d(c.df)) * (1 + d(c.l))) / divisor) - 1) * 100;
}

export function calcularBDI(p: ParametrosBDI, cronograma: EtapaReoneracao[] = CRONOGRAMA_LEI_14973_2024): ResultadoBDI {
  const d = (x: number) => (Number.isFinite(x) ? x : 0) / 100;
  const issEfetivo = (p.issAliquota || 0) * ((p.issBase || 0) / 100);
  const cprb = cprbAplicavel(p, cronograma);

  const tributosDetalhe = [
    { nome: 'PIS', aliquota: p.pis || 0 },
    { nome: 'COFINS', aliquota: p.cofins || 0 },
    { nome: `ISS (${fmt(p.issAliquota)}% × ${fmt(p.issBase)}% base)`, aliquota: issEfetivo },
    ...(p.regimePrevidenciario === 'desonerado' ? [{ nome: 'CPRB (desoneração)', aliquota: cprb }] : []),
    ...p.outros.filter((o) => o.nome || o.aliquota).map((o) => ({ nome: o.nome || 'Outro tributo', aliquota: o.aliquota || 0 })),
  ];
  const tributos = tributosDetalhe.reduce((acc, t) => acc + t.aliquota, 0);

  const fatorAdm = 1 + d(p.ac) + d(p.s) + d(p.r) + d(p.g);
  const fatorDf = 1 + d(p.df);
  const fatorL = 1 + d(p.l);
  const divisor = 1 - tributos / 100;

  if (divisor <= 0) {
    return { bdi: NaN, issEfetivo, cprb, tributos, tributosDetalhe, fatorAdm, fatorDf, fatorL, divisor, valido: false, erro: 'A soma dos tributos deve ser inferior a 100%.' };
  }
  const bdi = ((fatorAdm * fatorDf * fatorL) / divisor - 1) * 100;
  return { bdi: arred(bdi, 4), issEfetivo: arred(issEfetivo, 4), cprb, tributos: arred(tributos, 4), tributosDetalhe, fatorAdm, fatorDf, fatorL, divisor, valido: true };
}

/** Faixa de BDI recalculada com os quartis dos componentes e a carga tributária informada. */
export function faixaAjustada(ref: ReferenciaTCU, tributos: number): Faixa {
  const calc = (q: keyof Faixa) =>
    arred(formulaBDI({ ac: ref.ac[q], s: ref.sg[q], g: 0, r: ref.r[q], df: ref.df[q], l: ref.l[q] }, tributos), 2);
  return { min: calc('min'), med: calc('med'), max: calc('max') };
}

export type NivelAlerta = 'ok' | 'info' | 'aviso' | 'erro';

export interface Alerta {
  nivel: NivelAlerta;
  campo?: string;
  mensagem: string;
}

export type PosicaoFaixa = 'abaixo' | 'dentro' | 'acima';

export function posicaoNaFaixa(valor: number, f: Faixa, tolerancia = 0.005): PosicaoFaixa {
  if (valor < f.min - tolerancia) {return 'abaixo';}
  if (valor > f.max + tolerancia) {return 'acima';}
  return 'dentro';
}

export function valorComponente(p: ParametrosBDI, k: ComponenteChave): number {
  if (k === 'sg') {return (p.s || 0) + (p.g || 0);}
  return p[k] || 0;
}

export interface Analise {
  resultado: ResultadoBDI;
  faixaPublicada: Faixa;
  faixaAjustada: Faixa;
  posicao: PosicaoFaixa;
  posicaoPublicada: PosicaoFaixa;
  componentes: { chave: ComponenteChave; rotulo: string; valor: number; faixa: Faixa; posicao: PosicaoFaixa }[];
  alertas: Alerta[];
}

export function analisarBDI(p: ParametrosBDI, ref: ReferenciaTCU, cronograma: EtapaReoneracao[] = CRONOGRAMA_LEI_14973_2024): Analise {
  const resultado = calcularBDI(p, cronograma);
  const fa = faixaAjustada(ref, resultado.tributos);
  const alertas: Alerta[] = [];

  const componentes = (Object.keys(ROTULOS_COMPONENTES) as ComponenteChave[]).map((chave) => {
    const valor = valorComponente(p, chave);
    const faixa = ref[chave];
    const posicao = posicaoNaFaixa(valor, faixa);
    if (posicao === 'acima') {
      alertas.push({ nivel: 'aviso', campo: chave, mensagem: `${ROTULOS_COMPONENTES[chave]} (${fmt(valor)}%) acima do 3º quartil do TCU (${fmt(faixa.max)}%). Exige justificativa técnica fundamentada.` });
    } else if (posicao === 'abaixo') {
      alertas.push({ nivel: 'info', campo: chave, mensagem: `${ROTULOS_COMPONENTES[chave]} (${fmt(valor)}%) abaixo do 1º quartil (${fmt(faixa.min)}%). Verifique a exequibilidade.` });
    }
    return { chave, rotulo: ROTULOS_COMPONENTES[chave], valor, faixa, posicao };
  });

  if (!resultado.valido) {
    alertas.unshift({ nivel: 'erro', mensagem: resultado.erro ?? 'Parâmetros inválidos.' });
  }

  const posicao = resultado.valido ? posicaoNaFaixa(resultado.bdi, fa) : 'dentro';
  const posicaoPublicada = resultado.valido ? posicaoNaFaixa(resultado.bdi, ref.bdi) : 'dentro';

  if (resultado.valido) {
    if (posicao === 'acima') {
      alertas.unshift({ nivel: 'erro', mensagem: `BDI de ${fmt(resultado.bdi)}% acima do limite superior ajustado do TCU (${fmt(fa.max)}%). Risco de sobrepreço — justifique ou reduza os componentes.` });
    } else if (posicao === 'abaixo') {
      alertas.unshift({ nivel: 'aviso', mensagem: `BDI de ${fmt(resultado.bdi)}% abaixo do limite inferior ajustado (${fmt(fa.min)}%). Avalie risco de inexequibilidade.` });
    }
  }

  // ISS — LC 116/2003 e LC 157/2016
  if (p.issAliquota > 5) {alertas.push({ nivel: 'erro', campo: 'iss', mensagem: 'Alíquota de ISS superior ao máximo legal de 5% (LC 116/2003).' });}
  if (p.issAliquota > 0 && p.issAliquota < 2) {alertas.push({ nivel: 'aviso', campo: 'iss', mensagem: 'Alíquota de ISS inferior ao mínimo de 2% (LC 157/2016). Confirme a legislação municipal.' });}
  if (p.issBase < 0 || p.issBase > 100) {alertas.push({ nivel: 'erro', campo: 'iss', mensagem: 'Base de cálculo do ISS deve estar entre 0% e 100%.' });}

  // PIS/COFINS
  if (p.regimePisCofins === 'real') {
    alertas.push({ nivel: 'info', campo: 'pis', mensagem: 'Lucro Real: o TCU orienta usar as alíquotas efetivas (descontados os créditos), e não as nominais de 1,65% e 7,6%.' });
  }

  // Desoneração
  if (p.regimePrevidenciario === 'desonerado') {
    if (!desoneracaoDisponivel(p.anoReferencia, cronograma) && (p.cprbManual === null || p.cprbManual === undefined)) {
      alertas.push({ nivel: 'erro', campo: 'cprb', mensagem: `A desoneração da folha não existe em ${p.anoReferencia} (Lei 14.973/2024). Use o regime onerado.` });
    } else {
      alertas.push({ nivel: 'info', campo: 'cprb', mensagem: `Regime desonerado: CPRB de ${fmt(resultado.cprb)}% incluída no BDI. Utilize composições de custo com encargos sociais DESONERADOS (SINAPI/SICRO) e CPP de transição sobre a folha.` });
    }
  }
  if (p.anoReferencia >= 2025 && p.anoReferencia <= 2027) {
    alertas.push({ nivel: 'info', mensagem: `Ano de transição da reoneração (Lei 14.973/2024): compare os dois regimes antes de definir o orçamento.` });
  }

  // Reforma tributária (EC 132/2023 e LC 214/2025)
  if (p.anoReferencia === 2026) {
    alertas.push({ nivel: 'info', mensagem: 'Reforma tributária: em 2026 a CBS (0,9%) e o IBS (0,1%) são de teste e compensáveis com PIS/COFINS — sem impacto no BDI, salvo orientação diversa.' });
  } else if (p.anoReferencia >= 2027) {
    alertas.push({ nivel: 'aviso', mensagem: 'Reforma tributária: a partir de 2027 PIS/COFINS são substituídos pela CBS e, gradualmente, o ISS pelo IBS. Configure as alíquotas vigentes em "Outros tributos".' });
  }

  // Tributos vedados
  for (const o of p.outros) {
    if (/irpj|csll|imposto de renda|contribui[cç][aã]o social sobre o lucro/i.test(o.nome)) {
      alertas.push({ nivel: 'erro', campo: 'outros', mensagem: `"${o.nome}" não pode compor o BDI (Súmula TCU 254 — tributos de natureza direta e personalíssima).` });
    }
  }

  if (p.g > 0 && p.s === 0) {
    alertas.push({ nivel: 'info', mensagem: 'Garantia informada sem seguro. O TCU avalia Seguro + Garantia em conjunto.' });
  }

  return { resultado, faixaPublicada: ref.bdi, faixaAjustada: fa, posicao, posicaoPublicada, componentes, alertas };
}

/** Aplica um quartil da referência aos componentes, dividindo S+G igualmente. */
export function aplicarQuartil(p: ParametrosBDI, ref: ReferenciaTCU, q: keyof Faixa): ParametrosBDI {
  const sg = ref.sg[q];
  return {
    ...p,
    ac: ref.ac[q],
    s: arred(sg / 2, 4),
    g: arred(sg - arred(sg / 2, 4), 4),
    r: ref.r[q],
    df: ref.df[q],
    l: ref.l[q],
  };
}

export function fmt(v: number, casas = 2): string {
  if (!Number.isFinite(v)) {return '—';}
  return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function fmtMoeda(v: number): string {
  if (!Number.isFinite(v)) {return '—';}
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
