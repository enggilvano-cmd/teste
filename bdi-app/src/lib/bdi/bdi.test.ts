import { describe, it, expect } from 'vitest';
import {
  calcularBDI, analisarBDI, parametrosPadrao, faixaAjustada, aplicarQuartil,
  cprbEfetiva, compararRegimes, desoneracaoDisponivel, etapaDoAno,
  REFERENCIAS_TCU_2622_2013,
} from './index';

const edif = REFERENCIAS_TCU_2622_2013[0];

describe('fórmula do BDI (Acórdão 2622/2013)', () => {
  it('calcula o BDI onerado com valores conhecidos', () => {
    const p = { ...parametrosPadrao(2026), ac: 4, s: 0.4, g: 0.4, r: 1.27, df: 1.23, l: 7.4, pis: 0.65, cofins: 3, issAliquota: 5, issBase: 40 };
    const r = calcularBDI(p);
    // I = 0,65 + 3 + 2 = 5,65%
    expect(r.tributos).toBeCloseTo(5.65, 4);
    const esperado = ((1.0607 * 1.0123 * 1.074) / (1 - 0.0565) - 1) * 100;
    expect(r.bdi).toBeCloseTo(esperado, 3);
  });

  it('inclui a CPRB de transição quando desonerado', () => {
    const base = { ...parametrosPadrao(2026), issBase: 40 };
    const on = calcularBDI(base);
    const de = calcularBDI({ ...base, regimePrevidenciario: 'desonerado' });
    expect(de.cprb).toBeCloseTo(2.7, 4);
    expect(de.tributos).toBeCloseTo(on.tributos + 2.7, 4);
    expect(de.bdi).toBeGreaterThan(on.bdi);
  });

  it('respeita CPRB manual', () => {
    const r = calcularBDI({ ...parametrosPadrao(2026), regimePrevidenciario: 'desonerado', cprbManual: 1.5 });
    expect(r.cprb).toBe(1.5);
  });

  it('retorna inválido quando tributos >= 100%', () => {
    const r = calcularBDI({ ...parametrosPadrao(), outros: [{ id: '1', nome: 'x', aliquota: 100 }] });
    expect(r.valido).toBe(false);
  });
});

describe('cronograma da Lei 14.973/2024', () => {
  it.each([
    [2023, 4.5], [2024, 4.5], [2025, 3.6], [2026, 2.7], [2027, 1.8], [2028, 0], [2030, 0],
  ])('CPRB em %i = %f%%', (ano, esperado) => {
    expect(cprbEfetiva(ano)).toBeCloseTo(esperado, 4);
  });

  it('CPP de transição sobre a folha', () => {
    expect(etapaDoAno(2025).cppFolha).toBe(5);
    expect(etapaDoAno(2026).cppFolha).toBe(10);
    expect(etapaDoAno(2027).cppFolha).toBe(15);
    expect(etapaDoAno(2029).cppFolha).toBe(20);
  });

  it('desoneração indisponível a partir de 2028', () => {
    expect(desoneracaoDisponivel(2027)).toBe(true);
    expect(desoneracaoDisponivel(2028)).toBe(false);
  });

  it('ponto de equilíbrio folha/receita em 2026 = 27%', () => {
    const c = compararRegimes({ ano: 2026, receitaBruta: 1_000_000, folha: 400_000 });
    expect(c.pontoEquilibrioFolhaReceita).toBeCloseTo(27, 2);
    expect(c.custoOnerado).toBe(80_000);
    expect(c.custoDesonerado).toBe(40_000 + 27_000);
    expect(c.recomendado).toBe('desonerado');
    const c2 = compararRegimes({ ano: 2026, receitaBruta: 1_000_000, folha: 100_000 });
    expect(c2.recomendado).toBe('onerado');
  });
});

describe('limites do TCU', () => {
  it('faixa ajustada coerente (min <= med <= max)', () => {
    const f = faixaAjustada(edif, 5.65);
    expect(f.min).toBeLessThanOrEqual(f.med);
    expect(f.med).toBeLessThanOrEqual(f.max);
  });

  it('quartil médio fica dentro da faixa', () => {
    const p = aplicarQuartil(parametrosPadrao(2026), edif, 'med');
    const a = analisarBDI(p, edif);
    expect(a.posicao).toBe('dentro');
    expect(a.componentes.every((c) => c.posicao === 'dentro')).toBe(true);
  });

  it('acusa BDI acima do limite e componente acima do 3º quartil', () => {
    const p = { ...aplicarQuartil(parametrosPadrao(2026), edif, 'max'), l: 12 };
    const a = analisarBDI(p, edif);
    expect(a.posicao).toBe('acima');
    expect(a.alertas.some((x) => x.nivel === 'erro')).toBe(true);
    expect(a.componentes.find((c) => c.chave === 'l')?.posicao).toBe('acima');
  });

  it('bloqueia IRPJ/CSLL no BDI e ISS > 5%', () => {
    const p = { ...parametrosPadrao(2026), issAliquota: 6, outros: [{ id: '1', nome: 'IRPJ', aliquota: 1.2 }] };
    const a = analisarBDI(p, edif);
    expect(a.alertas.filter((x) => x.nivel === 'erro').length).toBeGreaterThanOrEqual(2);
  });

  it('erro ao usar desoneração em 2028', () => {
    const a = analisarBDI({ ...parametrosPadrao(2028), regimePrevidenciario: 'desonerado' }, edif);
    expect(a.alertas.some((x) => x.campo === 'cprb' && x.nivel === 'erro')).toBe(true);
  });
});
