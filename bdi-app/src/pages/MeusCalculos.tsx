import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FilePlus2, LayoutTemplate, Pencil, Search, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useCalculos, type CalculoRow } from '@/hooks/useCalculos';
import { useBdiConfig } from '@/hooks/useBdiConfig';
import { useToast } from '@/hooks/use-toast';
import { fmt } from '@/lib/bdi';

export default function MeusCalculos() {
  const { lista, excluir } = useCalculos();
  const { config } = useBdiConfig();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const [aba, setAba] = useState<'calculos' | 'modelos'>('calculos');
  const [remover, setRemover] = useState<CalculoRow | null>(null);

  const nomeTipo = (id: string) => config.referencias.find((r) => r.id === id)?.nome ?? id;
  const itens = (lista.data ?? [])
    .filter((c) => (aba === 'modelos' ? c.is_modelo : !c.is_modelo))
    .filter((c) => `${c.nome} ${c.obra ?? ''}`.toLowerCase().includes(busca.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Meus cálculos</h1>
          <p className="text-sm text-muted-foreground">Cálculos e modelos salvos na sua conta.</p>
        </div>
        <Button asChild><Link to="/"><FilePlus2 className="mr-2 h-4 w-4" />Novo cálculo</Link></Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={aba} onValueChange={(v) => setAba(v as typeof aba)}>
          <TabsList>
            <TabsTrigger value="calculos">Cálculos</TabsTrigger>
            <TabsTrigger value="modelos">Modelos</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nome ou obra" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
      </div>

      {lista.isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
      {lista.error && <p className="text-sm text-destructive">Erro ao carregar: {(lista.error as Error).message}</p>}
      {!lista.isLoading && itens.length === 0 && (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">
          {aba === 'modelos' ? 'Nenhum modelo salvo. Marque "Salvar como modelo" na calculadora.' : 'Nenhum cálculo salvo ainda.'}
        </CardContent></Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {itens.map((c) => (
          <Card key={c.id} className="flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base leading-snug">{c.nome}</CardTitle>
                <span className="text-xl font-bold tabular-nums text-primary">{c.bdi !== null ? `${fmt(Number(c.bdi))}%` : '—'}</span>
              </div>
              {c.obra && <p className="text-xs text-muted-foreground">{c.obra}</p>}
            </CardHeader>
            <CardContent className="mt-auto space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="secondary" className="font-normal">{nomeTipo(c.tipo_obra)}</Badge>
                {c.regime && <Badge variant="outline" className="capitalize">{c.regime}</Badge>}
                {c.ano_referencia && <Badge variant="outline">{c.ano_referencia}</Badge>}
              </div>
              <p className="text-[11px] text-muted-foreground">Atualizado em {new Date(c.updated_at).toLocaleString('pt-BR')}</p>
              <div className="flex gap-2">
                {c.is_modelo && (
                  <Button size="sm" className="flex-1" onClick={() => navigate(`/?modelo=${c.id}`)}>
                    <LayoutTemplate className="mr-1 h-4 w-4" />Usar modelo
                  </Button>
                )}
                <Button size="sm" variant="outline" className="flex-1" onClick={() => navigate(`/calculo/${c.id}`)}>
                  <Pencil className="mr-1 h-4 w-4" />Abrir
                </Button>
                <Button size="sm" variant="ghost" aria-label="Excluir" onClick={() => setRemover(c)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <AlertDialog open={!!remover} onOpenChange={(o) => !o && setRemover(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{remover?.nome}"?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!remover) {return;}
                try {
                  await excluir.mutateAsync(remover.id);
                  toast({ title: 'Excluído', description: remover.nome });
                } catch (e) {
                  toast({ title: 'Erro ao excluir', description: (e as Error).message, variant: 'destructive' });
                }
                setRemover(null);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
