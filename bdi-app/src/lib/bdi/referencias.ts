/**
 * Faixas referenciais de BDI — Acórdão TCU nº 2.622/2013 – Plenário.
 *
 * Valores em percentual (1º quartil, médio, 3º quartil).
 * S+G (seguro + garantia) é tratado de forma conjunta, como no acórdão.
 * A faixa de BDI publicada NÃO inclui a CPRB (desoneração da folha);
 * por isso o app também calcula uma "faixa ajustada" aplicando os quartis
 * dos componentes à mesma carga tributária informada pelo usuário.
 */

export interface Faixa {
  min: number; // 1º quartil
  med: number; // médio
  max: number; // 3º quartil
}

export type ComponenteChave = 'ac' | 'sg' | 'r' | 'df' | 'l';

export interface ReferenciaTCU {
  id: string;
  nome: string;
  descricao?: string;
  ac: Faixa;
  sg: Faixa;
  r: Faixa;
  df: Faixa;
  l: Faixa;
  bdi: Faixa;
  /** true = criada/alterada pelo usuário */
  personalizada?: boolean;
}

export const REFERENCIAS_TCU_2622_2013: ReferenciaTCU[] = [
  {
    id: 'edificacoes',
    nome: 'Construção de edifícios',
    descricao: 'Edificações, reformas e obras civis em geral',
    ac: { min: 3.0, med: 4.0, max: 5.5 },
    sg: { min: 0.8, med: 0.8, max: 1.0 },
    r: { min: 0.97, med: 1.27, max: 1.27 },
    df: { min: 0.59, med: 1.23, max: 1.39 },
    l: { min: 6.16, med: 7.4, max: 8.96 },
    bdi: { min: 20.34, med: 22.12, max: 25.0 },
  },
  {
    id: 'rodovias_ferrovias',
    nome: 'Construção de rodovias e ferrovias',
    descricao: 'Pavimentação, terraplenagem, obras de arte correntes',
    ac: { min: 3.8, med: 4.01, max: 4.67 },
    sg: { min: 0.32, med: 0.4, max: 0.74 },
    r: { min: 0.5, med: 0.56, max: 0.97 },
    df: { min: 1.02, med: 1.11, max: 1.21 },
    l: { min: 6.64, med: 7.3, max: 8.69 },
    bdi: { min: 19.6, med: 20.97, max: 24.23 },
  },
  {
    id: 'saneamento',
    nome: 'Redes de abastecimento de água, coleta de esgoto e correlatas',
    descricao: 'Saneamento, drenagem e construções correlatas',
    ac: { min: 3.43, med: 4.93, max: 6.71 },
    sg: { min: 0.28, med: 0.49, max: 0.75 },
    r: { min: 1.0, med: 1.39, max: 1.74 },
    df: { min: 0.94, med: 0.99, max: 1.17 },
    l: { min: 6.74, med: 8.04, max: 9.4 },
    bdi: { min: 20.76, med: 24.18, max: 26.44 },
  },
  {
    id: 'energia',
    nome: 'Estações e redes de distribuição de energia elétrica',
    descricao: 'Construção e manutenção',
    ac: { min: 5.29, med: 5.92, max: 7.93 },
    sg: { min: 0.25, med: 0.51, max: 0.56 },
    r: { min: 1.0, med: 1.48, max: 1.97 },
    df: { min: 1.01, med: 1.07, max: 1.11 },
    l: { min: 8.0, med: 8.31, max: 9.51 },
    bdi: { min: 24.0, med: 25.84, max: 27.86 },
  },
  {
    id: 'portuarias',
    nome: 'Obras portuárias, marítimas e fluviais',
    ac: { min: 4.0, med: 5.52, max: 7.85 },
    sg: { min: 0.81, med: 1.22, max: 1.99 },
    r: { min: 1.46, med: 2.32, max: 3.16 },
    df: { min: 0.94, med: 1.02, max: 1.33 },
    l: { min: 7.14, med: 8.4, max: 10.43 },
    bdi: { min: 22.8, med: 27.48, max: 30.95 },
  },
  {
    id: 'fornecimento',
    nome: 'Fornecimento de materiais e equipamentos (BDI diferenciado)',
    descricao: 'Aquisição relevante de materiais/equipamentos — Súmula TCU 253',
    ac: { min: 1.5, med: 3.45, max: 4.49 },
    sg: { min: 0.3, med: 0.48, max: 0.82 },
    r: { min: 0.56, med: 0.85, max: 0.89 },
    df: { min: 0.85, med: 0.85, max: 1.11 },
    l: { min: 3.5, med: 5.11, max: 6.22 },
    bdi: { min: 11.1, med: 14.02, max: 16.8 },
  },
];

export const ROTULOS_COMPONENTES: Record<ComponenteChave, string> = {
  ac: 'Administração Central',
  sg: 'Seguro + Garantia',
  r: 'Risco',
  df: 'Despesas Financeiras',
  l: 'Lucro',
};

export function clonarReferencias(refs: ReferenciaTCU[] = REFERENCIAS_TCU_2622_2013): ReferenciaTCU[] {
  return refs.map((r) => JSON.parse(JSON.stringify(r)) as ReferenciaTCU);
}
