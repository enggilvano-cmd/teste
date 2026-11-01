export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export interface Database {
  public: {
    Tables: {
      profiles: Table<{
        id: string; user_id: string; email: string; full_name: string | null; whatsapp: string | null;
        empresa: string | null; avatar_url: string | null; is_active: boolean; created_at: string; updated_at: string;
      }>;
      user_roles: Table<{ id: string; user_id: string; role: 'admin' | 'user'; created_at: string }>;
      bdi_calculos: Table<
        {
          id: string; user_id: string; nome: string; obra: string | null; tipo_obra: string; is_modelo: boolean;
          parametros: Json; bdi: number | null; ano_referencia: number | null; regime: 'onerado' | 'desonerado' | null;
          created_at: string; updated_at: string;
        },
        {
          id?: string; user_id: string; nome: string; obra?: string | null; tipo_obra: string; is_modelo?: boolean;
          parametros: Json; bdi?: number | null; ano_referencia?: number | null; regime?: 'onerado' | 'desonerado' | null;
        }
      >;
      bdi_config_usuario: Table<
        { user_id: string; referencias: Json | null; cronograma: Json | null; updated_at: string },
        { user_id: string; referencias?: Json | null; cronograma?: Json | null }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      has_role: { Args: { check_user_id: string; required_role: 'admin' | 'user' }; Returns: boolean };
    };
    Enums: { user_role: 'admin' | 'user' };
    CompositeTypes: Record<string, never>;
  };
}
