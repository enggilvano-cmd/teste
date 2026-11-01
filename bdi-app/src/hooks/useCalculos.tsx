import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Database, Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import type { ParametrosBDI } from '@/lib/bdi';

export type CalculoRow = Database['public']['Tables']['bdi_calculos']['Row'];

export interface CalculoSalvar {
  id?: string;
  nome: string;
  obra?: string;
  tipo_obra: string;
  is_modelo: boolean;
  parametros: ParametrosBDI;
  bdi: number;
}

export function useCalculos() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ['bdi-calculos', user?.id];

  const lista = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('bdi_calculos')
        .select('*')
        .eq('user_id', user!.id)
        .order('updated_at', { ascending: false });
      if (error) {throw error;}
      return data ?? [];
    },
  });

  const salvar = useMutation({
    mutationFn: async (c: CalculoSalvar) => {
      const row = {
        user_id: user!.id,
        nome: c.nome.trim(),
        obra: c.obra?.trim() || null,
        tipo_obra: c.tipo_obra,
        is_modelo: c.is_modelo,
        parametros: c.parametros as unknown as Json,
        bdi: Number.isFinite(c.bdi) ? Number(c.bdi.toFixed(4)) : null,
        ano_referencia: c.parametros.anoReferencia,
        regime: c.parametros.regimePrevidenciario,
      };
      if (c.id) {
        const { data, error } = await supabase.from('bdi_calculos').update(row).eq('id', c.id).select().single();
        if (error) {throw error;}
        return data;
      }
      const { data, error } = await supabase.from('bdi_calculos').insert(row).select().single();
      if (error) {throw error;}
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('bdi_calculos').delete().eq('id', id);
      if (error) {throw error;}
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return { lista, salvar, excluir };
}

export function useCalculo(id?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['bdi-calculo', id],
    enabled: !!user && !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('bdi_calculos').select('*').eq('id', id!).maybeSingle();
      if (error) {throw error;}
      return data;
    },
  });
}
