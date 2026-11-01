import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PercentInput } from '@/components/bdi/PercentInput';
import { useBdiConfig } from '@/hooks/useBdiConfig';
import { useToast } from '@/hooks/use-toast';
import {
  ALIQUOTA_CPRB_CONSTRUCAO, compararRegimes, CRONOGRAMA_LEI_14973_2024, type EtapaReoneracao, fmt, fmtMoeda,
} from '@/lib/bdi';
import { cn } from '@/lib/utils';

export default function Desoneracao() {
  const { config, salvar } = useBdiConfig();
  const { toast } = useToast();
  const [cronograma, setCronograma] = useState<EtapaReoneracao[]>(config.cronograma);
  const [receita, setReceita] = useState(1_000_000);
  const [folha, setFolha] = useState(300_000);
  const [aliquotaCheia, setAliquotaCheia] = useState(ALIQUOTA_CPRB_CONSTRUCAO);

  useEffect(() => setCronograma(config.cronograma), [config.cronograma]);

  const anos = useMemo(() => [...cronograma].sort((a, b) => a.ano - b.ano), [cronograma]);
  const comparativos = anos.map((e) => compararRegimes({ ano: e.ano, receitaBruta: receita, folha, aliquotaCprbCheia: aliquotaCheia, cronograma }));
  const anoAtual = new Date().getFullYear();
  const relacao = receita > 0 ? (folha / receita) * 100 : 0;

  const setEtapa = (ano: number, patch: Partial<EtapaReoneracao>) =>
    setCronograma((c) => c.map((e) => (e.ano === ano ? { ...e, ...patch } : e)));

  const salvarCronograma = async (valor: EtapaReoneracao[] | null) => {
    try {
      await salvar.mutateAsync({ cronograma: valor });
      toast({ title: valor ? 'Cronograma personalizado salvo' : 'Cronograma legal restaurado' });
    } catch (e) {
      toast({ title: 'Erro ao salvar', description: (e as Error).message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Desoneração da folha</h1>
        <p className="text-sm text-muted-foreground">
          Reoneração gradual da Lei 14.973/2024 para construção civil e infraestrutura (CPRB de {fmt(ALIQUOTA_CPRB_CONSTRUCAO, 1)}%).
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Simulador onerado × desonerado</CardTitle>
            <CardDescription>Valores anuais estimados da empresa ou do contrato.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Receita bruta</Label>
              <PercentInput suffix="R$" value={receita} min={0} onChange={setReceita} />
            </div>
            <div className="space-y-1.5">
              <Label>Folha de pagamento</Label>
              <PercentInput suffix="R$" value={folha} min={0} onChange={setFolha} />
            </div>
            <div className="space-y-1.5">
              <Label>Alíquota cheia da CPRB</Label>
              <PercentInput value={aliquotaCheia} min={0} onChange={setAliquotaCheia} />
            </div>
            <div className="rounded-lg bg-muted p-3 text-sm">
              Relação folha / receita: <strong className="tabular-nums">{fmt(relacao)}%</strong>
              <p className="mt-1 text-xs text-muted-foreground">
                A desoneração compensa quando essa relação supera o ponto de equilíbrio do ano (CPRB ÷ redução da CPP).
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Comparativo por ano</CardTitle>
            <CardDescription>Custo da contribuição previdenciária patronal em cada regime.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ano</TableHead>
                  <TableHead className="text-right">CPRB</TableHead>
                  <TableHead className="text-right">CPP folha</TableHead>
                  <TableHead className="text-right">Onerado</TableHead>
                  <TableHead className="text-right">Desonerado</TableHead>
                  <TableHead className="text-right">Equilíbrio</TableHead>
                  <TableHead>Melhor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {comparativos.map((c) => (
                  <TableRow key={c.ano} className={cn(c.ano === anoAtual && 'bg-primary/5')}>
                    <TableCell className="font-medium">{c.ano}{c.ano === anoAtual && <Badge variant="outline" className="ml-2">atual</Badge>}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.cprb > 0 ? `${fmt(c.cprb)}%` : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(c.cppDesonerado, 0)}%</TableCell>
                    <TableCell className="text-right tabular-nums">{fmtMoeda(c.custoOnerado)}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.cprb > 0 ? fmtMoeda(c.custoDesonerado) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.pontoEquilibrioFolhaReceita !== null ? `${fmt(c.pontoEquilibrioFolhaReceita)}%` : '—'}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {c.cprb === 0 ? <Badge variant="secondary">Só onerado</Badge>
                        : c.recomendado === 'desonerado' ? <Badge className="bg-success text-success-foreground hover:bg-success">Desonerado · {fmtMoeda(c.economia)}</Badge>
                          : c.recomendado === 'onerado' ? <Badge className="bg-warning text-warning-foreground hover:bg-warning">Onerado · {fmtMoeda(-c.economia)}</Badge>
                            : <Badge variant="outline">Indiferente</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Cronograma de reoneração {config.personalizado.cronograma && <Badge variant="outline" className="ml-2">personalizado</Badge>}</CardTitle>
              <CardDescription>Edite caso surja nova legislação ou decisão judicial. Usado em todos os cálculos da sua conta.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => { setCronograma(CRONOGRAMA_LEI_14973_2024.map((e) => ({ ...e }))); void salvarCronograma(null); }}>
                <RotateCcw className="mr-1 h-4 w-4" />Restaurar lei
              </Button>
              <Button size="sm" onClick={() => salvarCronograma(cronograma)} disabled={salvar.isPending}><Save className="mr-1 h-4 w-4" />Salvar</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ano</TableHead>
                <TableHead className="w-40">Fator da CPRB (%)</TableHead>
                <TableHead className="w-40">CPP sobre folha (%)</TableHead>
                <TableHead>CPRB resultante</TableHead>
                <TableHead>Observação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {anos.map((e) => (
                <TableRow key={e.ano}>
                  <TableCell className="font-medium">{e.ano}{e.ano === anos[anos.length - 1].ano ? '+' : ''}</TableCell>
                  <TableCell><PercentInput value={Math.round(e.fatorCprb * 10000) / 100} min={0} max={100} onChange={(v) => setEtapa(e.ano, { fatorCprb: v / 100 })} /></TableCell>
                  <TableCell><PercentInput value={e.cppFolha} min={0} max={100} onChange={(v) => setEtapa(e.ano, { cppFolha: v })} /></TableCell>
                  <TableCell className="tabular-nums">{fmt(aliquotaCheia * e.fatorCprb)}%</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{e.observacao}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Como isso afeta o orçamento</CardTitle></CardHeader>
        <CardContent className="grid gap-4 text-sm md:grid-cols-2">
          <div className="space-y-1">
            <h4 className="font-semibold">Regime onerado</h4>
            <p className="text-muted-foreground">CPP de 20% sobre a folha entra nos <strong>encargos sociais</strong> das composições (SINAPI/SICRO "não desonerado"). O BDI não inclui CPRB.</p>
          </div>
          <div className="space-y-1">
            <h4 className="font-semibold">Regime desonerado (2025–2027 em transição)</h4>
            <p className="text-muted-foreground">A CPRB do ano entra no <strong>BDI</strong> como tributo sobre a receita, e os encargos sociais passam a considerar apenas a CPP de transição. Use as tabelas "desoneradas" e confirme se o referencial já reflete a alíquota de transição do ano.</p>
          </div>
          <div className="space-y-1">
            <h4 className="font-semibold">Licitações</h4>
            <p className="text-muted-foreground">O orçamento-base deve ser coerente: encargos sociais das composições e BDI no mesmo regime. Avalie o regime mais vantajoso para a Administração e registre a escolha na memória de cálculo.</p>
          </div>
          <div className="space-y-1">
            <h4 className="font-semibold">A partir de 2028</h4>
            <p className="text-muted-foreground">Fim da CPRB: todos os orçamentos voltam ao regime onerado, com CPP integral de 20% sobre a folha.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
