import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import { clonarReferencias, CRONOGRAMA_LEI_14973_2024, type EtapaReoneracao, type ReferenciaTCU } from '@/lib/bdi';

export interface BdiConfig {
  referencias: ReferenciaTCU[];
  cronograma: EtapaReoneracao[];
  personalizado: { referencias: boolean; cronograma: boolean };
}

export const configPadrao = (): BdiConfig => ({
  referencias: clonarReferencias(),
  cronograma: CRONOGRAMA_LEI_14973_2024.map((e) => ({ ...e })),
  personalizado: { referencias: false, cronograma: false },
});

export function useBdiConfig() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ['bdi-config', user?.id];

  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async (): Promise<BdiConfig> => {
      const { data, error } = await supabase
        .from('bdi_config_usuario')
        .select('referencias, cronograma')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) {throw error;}
      const base = configPadrao();
      const refs = Array.isArray(data?.referencias) ? (data!.referencias as unknown as ReferenciaTCU[]) : null;
      const cron = Array.isArray(data?.cronograma) ? (data!.cronograma as unknown as EtapaReoneracao[]) : null;
      return {
        referencias: refs && refs.length ? refs : base.referencias,
        cronograma: cron && cron.length ? cron : base.cronograma,
        personalizado: { referencias: !!refs?.length, cronograma: !!cron?.length },
      };
    },
  });

  const salvar = useMutation({
    mutationFn: async (patch: { referencias?: ReferenciaTCU[] | null; cronograma?: EtapaReoneracao[] | null }) => {
      const row: { user_id: string; referencias?: Json | null; cronograma?: Json | null } = { user_id: user!.id };
      if (patch.referencias !== undefined) {row.referencias = patch.referencias as unknown as Json;}
      if (patch.cronograma !== undefined) {row.cronograma = patch.cronograma as unknown as Json;}
      const { error } = await supabase.from('bdi_config_usuario').upsert(row, { onConflict: 'user_id' });
      if (error) {throw error;}
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });

  return { config: query.data ?? configPadrao(), isLoading: query.isLoading, error: query.error, salvar };
}
