import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PercentInput } from '@/components/bdi/PercentInput';
import { useBdiConfig } from '@/hooks/useBdiConfig';
import { useToast } from '@/hooks/use-toast';
import {
  clonarReferencias, type Faixa, fmt, REFERENCIAS_TCU_2622_2013, type ReferenciaTCU, ROTULOS_COMPONENTES,
} from '@/lib/bdi';

const LINHAS: { chave: keyof Pick<ReferenciaTCU, 'ac' | 'sg' | 'r' | 'df' | 'l' | 'bdi'>; rotulo: string }[] = [
  { chave: 'ac', rotulo: ROTULOS_COMPONENTES.ac },
  { chave: 'sg', rotulo: ROTULOS_COMPONENTES.sg },
  { chave: 'r', rotulo: ROTULOS_COMPONENTES.r },
  { chave: 'df', rotulo: ROTULOS_COMPONENTES.df },
  { chave: 'l', rotulo: ROTULOS_COMPONENTES.l },
  { chave: 'bdi', rotulo: 'BDI (publicado, sem CPRB)' },
];

export default function Referencias() {
  const { config, salvar } = useBdiConfig();
  const { toast } = useToast();
  const [refs, setRefs] = useState<ReferenciaTCU[]>(config.referencias);
  useEffect(() => setRefs(config.referencias), [config.referencias]);

  const original = (id: string) => REFERENCIAS_TCU_2622_2013.find((r) => r.id === id);

  const setFaixa = (id: string, chave: string, q: keyof Faixa, v: number) =>
    setRefs((rs) => rs.map((r) => (r.id === id ? { ...r, personalizada: true, [chave]: { ...(r[chave as keyof ReferenciaTCU] as Faixa), [q]: v } } : r)));

  const adicionar = () => {
    const base = clonarReferencias([REFERENCIAS_TCU_2622_2013[0]])[0];
    setRefs((rs) => [...rs, { ...base, id: `custom-${crypto.randomUUID().slice(0, 8)}`, nome: 'Nova referência personalizada', descricao: 'Ex.: faixa interna do órgão, estudo próprio, outro acórdão', personalizada: true }]);
  };

  const persistir = async (valor: ReferenciaTCU[] | null) => {
    try {
      await salvar.mutateAsync({ referencias: valor });
      toast({ title: valor ? 'Referências salvas' : 'Referências do TCU restauradas' });
    } catch (e) {
      toast({ title: 'Erro ao salvar', description: (e as Error).message, variant: 'destructive' });
    }
  };

  const validar = (): string | null => {
    for (const r of refs) {
      for (const { chave, rotulo } of LINHAS) {
        const f = r[chave];
        if (!(f.min <= f.med && f.med <= f.max)) {return `${r.nome} — ${rotulo}: use 1º quartil ≤ médio ≤ 3º quartil.`;}
      }
      if (!r.nome.trim()) {return 'Toda referência precisa de nome.';}
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Limites do TCU</h1>
          <p className="text-sm text-muted-foreground">
            Faixas referenciais do Acórdão 2.622/2013-Plenário (1º quartil · médio · 3º quartil). Edite ou crie faixas próprias.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={adicionar}><Plus className="mr-1 h-4 w-4" />Nova referência</Button>
          <Button variant="outline" size="sm" onClick={() => { setRefs(clonarReferencias()); void persistir(null); }}><RotateCcw className="mr-1 h-4 w-4" />Restaurar TCU</Button>
          <Button
            size="sm"
            disabled={salvar.isPending}
            onClick={() => {
              const erro = validar();
              if (erro) {return toast({ title: 'Verifique as faixas', description: erro, variant: 'destructive' });}
              void persistir(refs);
            }}
          >
            <Save className="mr-1 h-4 w-4" />Salvar
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Regras aplicadas na verificação</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
          <p>• Cada componente é comparado à sua faixa. Valores acima do 3º quartil exigem justificativa técnica; abaixo do 1º quartil sinalizam risco de inexequibilidade.</p>
          <p>• O BDI total é comparado à <strong>faixa ajustada</strong>: os quartis dos componentes aplicados à mesma carga tributária (I) do cálculo — inclusive CPRB e ISS efetivo — e também à faixa publicada.</p>
          <p>• IRPJ e CSLL não podem integrar o BDI (Súmula TCU 254). Administração local, mobilização e canteiro devem estar no custo direto.</p>
          <p>• Fornecimento relevante de materiais/equipamentos deve ter BDI diferenciado (Súmula TCU 253).</p>
        </CardContent>
      </Card>

      <Accordion type="multiple" defaultValue={[refs[0]?.id]} className="space-y-3">
        {refs.map((r) => (
          <AccordionItem key={r.id} value={r.id} className="rounded-xl border bg-card px-4">
            <AccordionTrigger className="hover:no-underline">
              <div className="flex flex-wrap items-center gap-2 text-left">
                <span className="font-semibold">{r.nome}</span>
                {r.personalizada && <Badge variant="outline">personalizada</Badge>}
                <span className="text-xs text-muted-foreground tabular-nums">BDI {fmt(r.bdi.min)} – {fmt(r.bdi.max)}%</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="space-y-3">
              {r.id.startsWith('custom-') && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input value={r.nome} onChange={(e) => setRefs((rs) => rs.map((x) => (x.id === r.id ? { ...x, nome: e.target.value } : x)))} />
                  <Input value={r.descricao ?? ''} placeholder="Descrição / fonte" onChange={(e) => setRefs((rs) => rs.map((x) => (x.id === r.id ? { ...x, descricao: e.target.value } : x)))} />
                </div>
              )}
              {r.descricao && !r.id.startsWith('custom-') && <CardDescription>{r.descricao}</CardDescription>}
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Componente</TableHead>
                      <TableHead className="w-32 text-right">1º quartil</TableHead>
                      <TableHead className="w-32 text-right">Médio</TableHead>
                      <TableHead className="w-32 text-right">3º quartil</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {LINHAS.map(({ chave, rotulo }) => {
                      const orig = original(r.id)?.[chave];
                      return (
                        <TableRow key={chave}>
                          <TableCell className="font-medium">{rotulo}</TableCell>
                          {(['min', 'med', 'max'] as const).map((q) => (
                            <TableCell key={q}>
                              <PercentInput value={r[chave][q]} min={0} onChange={(v) => setFaixa(r.id, chave, q, v)} />
                              {orig && orig[q] !== r[chave][q] && <p className="mt-0.5 text-right text-[10px] text-muted-foreground">TCU: {fmt(orig[q])}</p>}
                            </TableCell>
                          ))}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="flex justify-end gap-2">
                {original(r.id) && r.personalizada && (
                  <Button variant="ghost" size="sm" onClick={() => setRefs((rs) => rs.map((x) => (x.id === r.id ? clonarReferencias([original(r.id)!])[0] : x)))}>
                    <RotateCcw className="mr-1 h-4 w-4" />Restaurar esta
                  </Button>
                )}
                {r.id.startsWith('custom-') && (
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setRefs((rs) => rs.filter((x) => x.id !== r.id))}>
                    <Trash2 className="mr-1 h-4 w-4" />Remover
                  </Button>
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
