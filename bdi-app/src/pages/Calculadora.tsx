import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, Copy, Download, Info, Plus, Printer, RotateCcw, Save, Trash2, XCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PercentInput } from '@/components/bdi/PercentInput';
import { FaixaBar } from '@/components/bdi/FaixaBar';
import { useToast } from '@/hooks/use-toast';
import { useBdiConfig } from '@/hooks/useBdiConfig';
import { useCalculo, useCalculos } from '@/hooks/useCalculos';
import {
  analisarBDI, aplicarQuartil, calcularBDI, cprbEfetiva, desoneracaoDisponivel, etapaDoAno, fmt, fmtMoeda,
  parametrosPadrao, PIS_COFINS_PRESETS, type Alerta, type ParametrosBDI, type RegimePisCofins,
} from '@/lib/bdi';
import { cn } from '@/lib/utils';

const RASCUNHO_KEY = 'bdi-rascunho-v1';
const ANO_ATUAL = new Date().getFullYear();
const ANOS = Array.from({ length: 7 }, (_, i) => 2024 + i);

interface Estado {
  nome: string;
  obra: string;
  tipoId: string;
  isModelo: boolean;
  custoDireto: number;
  params: ParametrosBDI;
}

const estadoInicial = (): Estado => ({
  nome: '',
  obra: '',
  tipoId: 'edificacoes',
  isModelo: false,
  custoDireto: 0,
  params: parametrosPadrao(ANO_ATUAL),
});

function lerRascunho(): Estado | null {
  try {
    const raw = localStorage.getItem(RASCUNHO_KEY);
    return raw ? { ...estadoInicial(), ...(JSON.parse(raw) as Estado) } : null;
  } catch {
    return null;
  }
}

export default function Calculadora() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const modeloId = search.get('modelo') ?? undefined;
  const navigate = useNavigate();
  const { toast } = useToast();
  const { config } = useBdiConfig();
  const { salvar } = useCalculos();
  const carregado = useCalculo(id ?? modeloId);

  const [estado, setEstado] = useState<Estado>(() => (id || modeloId ? estadoInicial() : lerRascunho() ?? estadoInicial()));
  const { params } = estado;

  // Carrega cálculo salvo ou modelo
  useEffect(() => {
    const row = carregado.data;
    if (!row) {return;}
    const p = { ...parametrosPadrao(ANO_ATUAL), ...(row.parametros as unknown as ParametrosBDI) };
    setEstado((e) => ({
      ...e,
      nome: modeloId ? '' : row.nome,
      obra: modeloId ? '' : row.obra ?? '',
      tipoId: row.tipo_obra,
      isModelo: modeloId ? false : row.is_modelo,
      params: modeloId ? { ...p, anoReferencia: ANO_ATUAL } : p,
    }));
  }, [carregado.data, modeloId]);

  // Rascunho local (apenas conveniência do navegador)
  useEffect(() => {
    if (id) {return;}
    try { localStorage.setItem(RASCUNHO_KEY, JSON.stringify(estado)); } catch { /* storage indisponível */ }
  }, [estado, id]);

  const ref = config.referencias.find((r) => r.id === estado.tipoId) ?? config.referencias[0];
  const analise = useMemo(() => analisarBDI(params, ref, config.cronograma), [params, ref, config.cronograma]);
  const outroRegime = useMemo(
    () => calcularBDI({ ...params, regimePrevidenciario: params.regimePrevidenciario === 'onerado' ? 'desonerado' : 'onerado', cprbManual: null }, config.cronograma),
    [params, config.cronograma],
  );
  const etapa = etapaDoAno(params.anoReferencia, config.cronograma);
  const desonDisp = desoneracaoDisponivel(params.anoReferencia, config.cronograma);
  const cprbAno = cprbEfetiva(params.anoReferencia, params.cprbAliquotaCheia, config.cronograma);
  const { resultado: r } = analise;

  const setP = (patch: Partial<ParametrosBDI>) => setEstado((e) => ({ ...e, params: { ...e.params, ...patch } }));

  const setRegimePisCofins = (v: RegimePisCofins) => {
    if (v === 'personalizado') {return setP({ regimePisCofins: v });}
    setP({ regimePisCofins: v, pis: PIS_COFINS_PRESETS[v].pis, cofins: PIS_COFINS_PRESETS[v].cofins });
  };

  const onSalvar = async (comoNovo = false) => {
    if (!estado.nome.trim()) {
      toast({ title: 'Informe um nome', description: 'Dê um nome ao cálculo antes de salvar.', variant: 'destructive' });
      return;
    }
    try {
      const salvo = await salvar.mutateAsync({
        id: comoNovo ? undefined : id,
        nome: estado.nome,
        obra: estado.obra,
        tipo_obra: estado.tipoId,
        is_modelo: estado.isModelo,
        parametros: params,
        bdi: r.bdi,
      });
      toast({ title: estado.isModelo ? 'Modelo salvo' : 'Cálculo salvo', description: `${salvo.nome} — BDI ${fmt(r.bdi)}%` });
      if (!id || comoNovo) {navigate(`/calculo/${salvo.id}`, { replace: true });}
    } catch (e) {
      toast({ title: 'Erro ao salvar', description: (e as Error).message, variant: 'destructive' });
    }
  };

  const novo = () => {
    try { localStorage.removeItem(RASCUNHO_KEY); } catch { /* ignore */ }
    setEstado(estadoInicial());
    navigate('/', { replace: true });
  };

  const exportarJSON = () => {
    const blob = new Blob([JSON.stringify({ ...estado, tipoObra: ref.nome, resultado: r, faixaAjustada: analise.faixaAjustada, faixaPublicada: analise.faixaPublicada }, null, 2)], { type: 'application/json' });
    baixar(blob, `bdi-${slug(estado.nome || 'calculo')}.json`);
  };

  const exportarCSV = () => {
    const linhas = [
      ['Item', 'Valor (%)', 'Faixa TCU mín', 'Faixa TCU méd', 'Faixa TCU máx'],
      ...analise.componentes.map((c) => [c.rotulo, c.valor, c.faixa.min, c.faixa.med, c.faixa.max]),
      ...r.tributosDetalhe.map((t) => [t.nome, t.aliquota, '', '', '']),
      ['Tributos (I)', r.tributos, '', '', ''],
      ['BDI', r.bdi, analise.faixaAjustada.min, analise.faixaAjustada.med, analise.faixaAjustada.max],
    ];
    const csv = linhas.map((l) => l.map((v) => (typeof v === 'number' ? fmt(v, 4) : `"${String(v).replace(/"/g, '""')}"`)).join(';')).join('\n');
    baixar(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }), `bdi-${slug(estado.nome || 'calculo')}.csv`);
  };

  const precoVenda = estado.custoDireto > 0 && r.valido ? estado.custoDireto * (1 + r.bdi / 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Calculadora de BDI</h1>
          <p className="text-sm text-muted-foreground">
            Fórmula do Acórdão TCU 2.622/2013 · desoneração conforme Lei 14.973/2024 · ano {params.anoReferencia}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={novo}><RotateCcw className="mr-1 h-4 w-4" />Novo</Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-1 h-4 w-4" />Imprimir</Button>
          <Button variant="outline" size="sm" onClick={exportarCSV}><Download className="mr-1 h-4 w-4" />CSV</Button>
          <Button variant="outline" size="sm" onClick={exportarJSON}><Download className="mr-1 h-4 w-4" />JSON</Button>
          {id && <Button variant="outline" size="sm" onClick={() => onSalvar(true)} disabled={salvar.isPending}><Copy className="mr-1 h-4 w-4" />Salvar cópia</Button>}
          <Button size="sm" onClick={() => onSalvar()} disabled={salvar.isPending}><Save className="mr-1 h-4 w-4" />{salvar.isPending ? 'Salvando...' : 'Salvar'}</Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          {/* Identificação */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Identificação</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="nome">Nome do cálculo *</Label>
                <Input id="nome" value={estado.nome} placeholder="Ex.: BDI obras civis 2026" onChange={(e) => setEstado({ ...estado, nome: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="obra">Obra / contrato</Label>
                <Input id="obra" value={estado.obra} placeholder="Ex.: Escola Municipal — Lote 2" onChange={(e) => setEstado({ ...estado, obra: e.target.value })} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tipo de obra (referência TCU)</Label>
                <Select value={estado.tipoId} onValueChange={(v) => setEstado({ ...estado, tipoId: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {config.referencias.map((rf) => (
                      <SelectItem key={rf.id} value={rf.id}>{rf.nome}{rf.personalizada ? ' (personalizada)' : ''}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Ano de referência</Label>
                <Select value={String(params.anoReferencia)} onValueChange={(v) => setP({ anoReferencia: Number(v), cprbManual: null })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ANOS.map((a) => <SelectItem key={a} value={String(a)}>{a}{a === ANO_ATUAL ? ' (atual)' : ''}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cd">Custo direto (opcional)</Label>
                <PercentInput id="cd" suffix="R$" value={estado.custoDireto} min={0} onChange={(v) => setEstado({ ...estado, custoDireto: v })} />
              </div>
              <div className="flex items-center gap-3 sm:col-span-2">
                <Switch id="modelo" checked={estado.isModelo} onCheckedChange={(v) => setEstado({ ...estado, isModelo: v })} />
                <Label htmlFor="modelo" className="font-normal">Salvar como <strong>modelo</strong> reutilizável</Label>
              </div>
            </CardContent>
          </Card>

          {/* Componentes */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Componentes do BDI</CardTitle>
                  <CardDescription>Faixas do TCU para: {ref.nome}</CardDescription>
                </div>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" onClick={() => setEstado({ ...estado, params: aplicarQuartil(params, ref, 'min') })}>1º quartil</Button>
                  <Button variant="outline" size="sm" onClick={() => setEstado({ ...estado, params: aplicarQuartil(params, ref, 'med') })}>Médio</Button>
                  <Button variant="outline" size="sm" onClick={() => setEstado({ ...estado, params: aplicarQuartil(params, ref, 'max') })}>3º quartil</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <LinhaComp rotulo="Administração Central (AC)" ajuda="Rateio dos custos da sede da empresa." valor={params.ac} onChange={(v) => setP({ ac: v })} comp={analise.componentes[0]} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Seguro (S)</Label>
                  <PercentInput value={params.s} min={0} onChange={(v) => setP({ s: v })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Garantia (G)</Label>
                  <PercentInput value={params.g} min={0} onChange={(v) => setP({ g: v })} />
                </div>
              </div>
              <ComparaFaixa comp={analise.componentes[1]} />
              <LinhaComp rotulo="Risco (R)" ajuda="Incertezas do orçamento — não inclui eventos imprevisíveis (álea extraordinária)." valor={params.r} onChange={(v) => setP({ r: v })} comp={analise.componentes[2]} />
              <LinhaComp rotulo="Despesas Financeiras (DF)" ajuda="Custo do capital entre o desembolso e o recebimento." valor={params.df} onChange={(v) => setP({ df: v })} comp={analise.componentes[3]} />
              <LinhaComp rotulo="Lucro (L)" ajuda="Remuneração bruta do construtor." valor={params.l} onChange={(v) => setP({ l: v })} comp={analise.componentes[4]} />
            </CardContent>
          </Card>

          {/* Tributos */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Tributos sobre a receita (I)</CardTitle>
              <CardDescription>IRPJ e CSLL não compõem o BDI (Súmula TCU 254).</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-3">
                  <Label>Regime de PIS/COFINS</Label>
                  <Select value={params.regimePisCofins} onValueChange={(v) => setRegimePisCofins(v as RegimePisCofins)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="presumido">{PIS_COFINS_PRESETS.presumido.rotulo}</SelectItem>
                      <SelectItem value="real">{PIS_COFINS_PRESETS.real.rotulo}</SelectItem>
                      <SelectItem value="personalizado">Personalizado / alíquota efetiva</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>PIS</Label>
                  <PercentInput value={params.pis} min={0} onChange={(v) => setP({ pis: v, regimePisCofins: 'personalizado' })} />
                </div>
                <div className="space-y-1.5">
                  <Label>COFINS</Label>
                  <PercentInput value={params.cofins} min={0} onChange={(v) => setP({ cofins: v, regimePisCofins: 'personalizado' })} />
                </div>
                <div />
                <div className="space-y-1.5">
                  <Label>ISS — alíquota municipal</Label>
                  <PercentInput value={params.issAliquota} min={0} onChange={(v) => setP({ issAliquota: v })} aria-invalid={params.issAliquota > 5} />
                </div>
                <div className="space-y-1.5">
                  <Label>ISS — base (% da receita)</Label>
                  <PercentInput value={params.issBase} min={0} max={100} onChange={(v) => setP({ issBase: v })} />
                </div>
                <div className="space-y-1.5">
                  <Label>ISS efetivo</Label>
                  <div className="h-10 flex items-center justify-end rounded-md border bg-muted/50 px-3 text-sm tabular-nums">{fmt(r.issEfetivo)}%</div>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Label className="text-sm">Regime previdenciário</Label>
                    <p className="text-xs text-muted-foreground">
                      {desonDisp
                        ? `${params.anoReferencia}: CPRB ${fmt(cprbAno)}% sobre a receita + CPP ${fmt(etapa.cppFolha, 0)}% sobre a folha`
                        : `${params.anoReferencia}: desoneração extinta — CPP integral de 20% sobre a folha`}
                    </p>
                  </div>
                  <div className="flex rounded-lg border p-0.5">
                    {(['onerado', 'desonerado'] as const).map((rg) => (
                      <button
                        key={rg}
                        type="button"
                        onClick={() => setP({ regimePrevidenciario: rg })}
                        className={cn('rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors',
                          params.regimePrevidenciario === rg ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
                      >
                        {rg}
                      </button>
                    ))}
                  </div>
                </div>
                {params.regimePrevidenciario === 'desonerado' && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>CPRB — alíquota cheia</Label>
                      <PercentInput value={params.cprbAliquotaCheia} min={0} onChange={(v) => setP({ cprbAliquotaCheia: v })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Fator do ano</Label>
                      <div className="h-10 flex items-center justify-end rounded-md border bg-muted/50 px-3 text-sm tabular-nums">{fmt(etapa.fatorCprb * 100, 0)}%</div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1">CPRB aplicada
                        {params.cprbManual !== null && params.cprbManual !== undefined && (
                          <button type="button" className="text-xs text-primary underline" onClick={() => setP({ cprbManual: null })}>(auto)</button>
                        )}
                      </Label>
                      <PercentInput value={r.cprb} min={0} onChange={(v) => setP({ cprbManual: v })} />
                    </div>
                  </div>
                )}
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Outros tributos (CBS, IBS, taxas municipais...)</Label>
                  <Button variant="outline" size="sm" onClick={() => setP({ outros: [...params.outros, { id: crypto.randomUUID(), nome: '', aliquota: 0 }] })}>
                    <Plus className="mr-1 h-4 w-4" />Adicionar
                  </Button>
                </div>
                {params.outros.length === 0 && <p className="text-xs text-muted-foreground">Nenhum tributo adicional.</p>}
                {params.outros.map((o, i) => (
                  <div key={o.id} className="flex gap-2">
                    <Input placeholder="Nome do tributo" value={o.nome} onChange={(e) => setP({ outros: params.outros.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)) })} />
                    <PercentInput className="w-32 shrink-0" value={o.aliquota} min={0} onChange={(v) => setP({ outros: params.outros.map((x, j) => (j === i ? { ...x, aliquota: v } : x)) })} />
                    <Button variant="ghost" size="icon" aria-label="Remover" onClick={() => setP({ outros: params.outros.filter((_, j) => j !== i) })}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Resultado */}
        <div className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <Card className={cn('border-2', analise.posicao === 'dentro' ? 'border-success/40' : analise.posicao === 'acima' ? 'border-destructive/50' : 'border-warning/50')}>
            <CardHeader className="pb-2">
              <CardDescription>BDI calculado — {params.regimePrevidenciario}</CardDescription>
              <div className="flex items-end justify-between gap-2">
                <div className="text-5xl font-bold tracking-tight tabular-nums">{fmt(r.bdi)}<span className="text-2xl text-muted-foreground">%</span></div>
                <StatusBadge posicao={analise.posicao} valido={r.valido} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Faixa TCU ajustada aos tributos</span>
                  <span className="tabular-nums">méd. {fmt(analise.faixaAjustada.med)}%</span>
                </div>
                <FaixaBar valor={r.bdi} faixa={analise.faixaAjustada} posicao={analise.posicao} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Info2 rotulo="Faixa publicada (sem CPRB)" valor={`${fmt(analise.faixaPublicada.min)} – ${fmt(analise.faixaPublicada.max)}%`} />
                <Info2 rotulo="Tributos (I)" valor={`${fmt(r.tributos)}%`} />
                <Info2
                  rotulo={`BDI ${params.regimePrevidenciario === 'onerado' ? 'desonerado' : 'onerado'}`}
                  valor={params.regimePrevidenciario === 'onerado' && !desonDisp ? 'indisponível' : `${fmt(outroRegime.bdi)}%`}
                />
                <Info2 rotulo="Diferença" valor={params.regimePrevidenciario === 'onerado' && !desonDisp ? '—' : `${fmt(r.bdi - outroRegime.bdi)} p.p.`} />
                {precoVenda > 0 && (
                  <>
                    <Info2 rotulo="Custo direto" valor={fmtMoeda(estado.custoDireto)} />
                    <Info2 rotulo="Preço de venda" valor={fmtMoeda(precoVenda)} destaque />
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Conformidade</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {analise.alertas.length === 0 && (
                <AlertaItem a={{ nivel: 'ok', mensagem: 'Todos os componentes e o BDI estão dentro das faixas de referência do TCU.' }} />
              )}
              {analise.alertas.map((a, i) => <AlertaItem key={i} a={a} />)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Memória de cálculo</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <code className="block rounded-lg bg-muted p-3 text-xs leading-relaxed">
                BDI = [(1+AC+S+R+G) × (1+DF) × (1+L) / (1−I)] − 1
              </code>
              <div className="space-y-1 tabular-nums text-xs">
                <Linha k="(1+AC+S+R+G)" v={fmt(r.fatorAdm, 6)} />
                <Linha k="(1+DF)" v={fmt(r.fatorDf, 6)} />
                <Linha k="(1+L)" v={fmt(r.fatorL, 6)} />
                <Linha k="(1−I)" v={fmt(r.divisor, 6)} />
                <Separator className="my-1" />
                {r.tributosDetalhe.map((t) => <Linha key={t.nome} k={t.nome} v={`${fmt(t.aliquota, 4)}%`} />)}
                <Linha k="I total" v={`${fmt(r.tributos, 4)}%`} forte />
                <Separator className="my-1" />
                <Linha k="BDI" v={`${fmt(r.bdi, 4)}%`} forte />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function LinhaComp({ rotulo, ajuda, valor, onChange, comp }: {
  rotulo: string; ajuda: string; valor: number; onChange: (v: number) => void; comp: ReturnType<typeof analisarBDI>['componentes'][number];
}) {
  return (
    <div className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[1fr_140px]">
      <div className="space-y-0.5">
        <Label className="flex items-center gap-1">
          {rotulo}
          <Tooltip>
            <TooltipTrigger asChild><Info className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger>
            <TooltipContent className="max-w-xs">{ajuda}</TooltipContent>
          </Tooltip>
        </Label>
        <FaixaBar valor={comp.valor} faixa={comp.faixa} posicao={comp.posicao} compacto />
        <p className="text-[11px] text-muted-foreground tabular-nums">
          TCU: {fmt(comp.faixa.min)} · {fmt(comp.faixa.med)} · {fmt(comp.faixa.max)}%
        </p>
      </div>
      <PercentInput value={valor} min={0} onChange={onChange} aria-invalid={comp.posicao === 'acima'} />
    </div>
  );
}

function ComparaFaixa({ comp }: { comp: ReturnType<typeof analisarBDI>['componentes'][number] }) {
  return (
    <div className="-mt-2">
      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
        <span>S + G = {fmt(comp.valor)}%</span>
        <span>TCU: {fmt(comp.faixa.min)} · {fmt(comp.faixa.med)} · {fmt(comp.faixa.max)}%</span>
      </div>
      <FaixaBar valor={comp.valor} faixa={comp.faixa} posicao={comp.posicao} compacto />
    </div>
  );
}

function StatusBadge({ posicao, valido }: { posicao: string; valido: boolean }) {
  if (!valido) {return <Badge variant="destructive">Inválido</Badge>;}
  if (posicao === 'dentro') {return <Badge className="bg-success text-success-foreground hover:bg-success">Dentro da faixa</Badge>;}
  if (posicao === 'acima') {return <Badge variant="destructive">Acima do limite</Badge>;}
  return <Badge className="bg-warning text-warning-foreground hover:bg-warning">Abaixo da faixa</Badge>;
}

function AlertaItem({ a }: { a: Alerta }) {
  const map = {
    ok: { Icon: CheckCircle2, cls: 'text-success bg-success/10' },
    info: { Icon: Info, cls: 'text-primary bg-primary/10' },
    aviso: { Icon: AlertTriangle, cls: 'text-warning bg-warning/10' },
    erro: { Icon: XCircle, cls: 'text-destructive bg-destructive/10' },
  }[a.nivel];
  return (
    <div className={cn('flex gap-2 rounded-lg p-2.5 text-xs leading-relaxed', map.cls)}>
      <map.Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="text-foreground">{a.mensagem}</span>
    </div>
  );
}

function Info2({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/60 p-2.5">
      <div className="text-[11px] text-muted-foreground">{rotulo}</div>
      <div className={cn('font-semibold tabular-nums', destaque && 'text-primary')}>{valor}</div>
    </div>
  );
}

function Linha({ k, v, forte }: { k: string; v: string; forte?: boolean }) {
  return (
    <div className={cn('flex justify-between gap-2', forte && 'font-semibold')}>
      <span className="text-muted-foreground">{k}</span>
      <span>{v}</span>
    </div>
  );
}

function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slug(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'calculo';
}
