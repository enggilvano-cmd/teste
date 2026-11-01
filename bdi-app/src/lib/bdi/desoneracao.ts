/**
 * Regras de desoneração da folha (CPRB) para a construção civil.
 *
 * - Lei 12.546/2011 (CPRB), alíquota da construção civil e de obras de
 *   infraestrutura (CNAE 412, 421, 422, 429, 431, 432, 433, 439): 4,5%
 *   (Lei 13.161/2015).
 * - Lei 14.973/2024: reoneração gradual a partir de 2025.
 *     Ano   | CPRB (fator s/ 4,5%) | CPP 20% s/ folha
 *     2024  | 100% → 4,50%         | 0%
 *     2025  |  80% → 3,60%         | 5%
 *     2026  |  60% → 2,70%         | 10%
 *     2027  |  40% → 1,80%         | 15%
 *     2028+ |  —   (extinta)       | 20% (regime onerado integral)
 *
 * Todos os percentuais são editáveis na interface (cronograma personalizável).
 */

export interface EtapaReoneracao {
  ano: number;
  /** fração da alíquota cheia da CPRB que permanece (0–1) */
  fatorCprb: number;
  /** alíquota da CPP patronal sobre a folha devida pelo optante (%) */
  cppFolha: number;
  observacao?: string;
}

export const ALIQUOTA_CPRB_CONSTRUCAO = 4.5;
export const CPP_INTEGRAL = 20;

export const CRONOGRAMA_LEI_14973_2024: EtapaReoneracao[] = [
  { ano: 2024, fatorCprb: 1.0, cppFolha: 0, observacao: 'CPRB integral (Lei 12.546/2011)' },
  { ano: 2025, fatorCprb: 0.8, cppFolha: 5, observacao: 'Transição — Lei 14.973/2024' },
  { ano: 2026, fatorCprb: 0.6, cppFolha: 10, observacao: 'Transição — Lei 14.973/2024' },
  { ano: 2027, fatorCprb: 0.4, cppFolha: 15, observacao: 'Transição — Lei 14.973/2024' },
  { ano: 2028, fatorCprb: 0, cppFolha: 20, observacao: 'Fim da desoneração — CPP integral' },
];

export function etapaDoAno(
  ano: number,
  cronograma: EtapaReoneracao[] = CRONOGRAMA_LEI_14973_2024,
): EtapaReoneracao {
  const ordenado = [...cronograma].sort((a, b) => a.ano - b.ano);
  if (ordenado.length === 0) {
    return { ano, fatorCprb: 0, cppFolha: CPP_INTEGRAL };
  }
  if (ano <= ordenado[0].ano) {return { ...ordenado[0], ano };}
  let atual = ordenado[0];
  for (const e of ordenado) {
    if (e.ano <= ano) {atual = e;}
  }
  return { ...atual, ano };
}

/** Alíquota efetiva da CPRB (%) para o ano. 0 quando a desoneração não existe mais. */
export function cprbEfetiva(
  ano: number,
  aliquotaCheia: number = ALIQUOTA_CPRB_CONSTRUCAO,
  cronograma: EtapaReoneracao[] = CRONOGRAMA_LEI_14973_2024,
): number {
  return arred(aliquotaCheia * etapaDoAno(ano, cronograma).fatorCprb, 4);
}

export function desoneracaoDisponivel(
  ano: number,
  cronograma: EtapaReoneracao[] = CRONOGRAMA_LEI_14973_2024,
): boolean {
  return etapaDoAno(ano, cronograma).fatorCprb > 0;
}

export interface ComparativoRegime {
  ano: number;
  cprb: number; // %
  cppDesonerado: number; // %
  /** custo previdenciário patronal no regime onerado (R$) */
  custoOnerado: number;
  /** custo previdenciário patronal no regime desonerado (R$) */
  custoDesonerado: number;
  economia: number; // onerado − desonerado (R$; positivo = desoneração vantajosa)
  /** relação folha/receita a partir da qual a desoneração passa a compensar (%) */
  pontoEquilibrioFolhaReceita: number | null;
  recomendado: 'onerado' | 'desonerado' | 'indiferente';
}

/**
 * Compara o custo da contribuição patronal nos dois regimes.
 * onerado:    20% × folha
 * desonerado: CPP_transição × folha + CPRB × receita bruta
 */
export function compararRegimes(params: {
  ano: number;
  receitaBruta: number;
  folha: number;
  aliquotaCprbCheia?: number;
  cronograma?: EtapaReoneracao[];
  cppIntegral?: number;
}): ComparativoRegime {
  const cronograma = params.cronograma ?? CRONOGRAMA_LEI_14973_2024;
  const cppInt = params.cppIntegral ?? CPP_INTEGRAL;
  const etapa = etapaDoAno(params.ano, cronograma);
  const cprb = cprbEfetiva(params.ano, params.aliquotaCprbCheia ?? ALIQUOTA_CPRB_CONSTRUCAO, cronograma);
  const custoOnerado = (cppInt / 100) * params.folha;
  const custoDesonerado = cprb > 0
    ? (etapa.cppFolha / 100) * params.folha + (cprb / 100) * params.receitaBruta
    : custoOnerado;
  const economia = custoOnerado - custoDesonerado;
  const deltaCpp = cppInt - etapa.cppFolha;
  const pontoEquilibrioFolhaReceita = cprb > 0 && deltaCpp > 0 ? arred((cprb / deltaCpp) * 100, 2) : null;
  let recomendado: ComparativoRegime['recomendado'] = 'indiferente';
  if (cprb > 0 && Math.abs(economia) > 0.005) {recomendado = economia > 0 ? 'desonerado' : 'onerado';}
  if (cprb === 0) {recomendado = 'onerado';}
  return {
    ano: params.ano,
    cprb,
    cppDesonerado: cprb > 0 ? etapa.cppFolha : cppInt,
    custoOnerado: arred(custoOnerado, 2),
    custoDesonerado: arred(custoDesonerado, 2),
    economia: arred(economia, 2),
    pontoEquilibrioFolhaReceita,
    recomendado,
  };
}

export function arred(v: number, casas = 2): number {
  const f = 10 ** casas;
  return Math.round((v + Number.EPSILON) * f) / f;
}
