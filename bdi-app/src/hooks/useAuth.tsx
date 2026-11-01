import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AuthError, Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export type AppRole = 'admin' | 'user';

export interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name?: string;
  whatsapp?: string;
  empresa?: string;
  is_active: boolean;
  role: AppRole;
  created_at: string;
  updated_at: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (email: string, password: string, fullName: string, whatsapp?: string, empresa?: string) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<{ error: AuthError | null }>;
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
  updatePassword: (password: string) => Promise<{ error: AuthError | null }>;
  isAdmin: () => boolean;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOGOUT_CHANNEL = 'bdi-auth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchProfile = useCallback(async (u: User): Promise<Profile | null> => {
    const { data: profileData, error } = await supabase
      .from('profiles')
      .select('id, user_id, email, full_name, whatsapp, empresa, is_active, created_at, updated_at')
      .eq('user_id', u.id)
      .maybeSingle();

    if (error) {
      console.error('Erro ao carregar perfil:', error);
      toast({ title: 'Erro', description: 'Não foi possível carregar o perfil do usuário.', variant: 'destructive' });
      return null;
    }

    // Papel vem de user_roles (boa prática de segurança)
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', u.id);
    const role: AppRole = roles?.some((r) => r.role === 'admin') ? 'admin' : 'user';

    if (!profileData) {
      // Trigger handle_new_user ainda não rodou / perfil ausente: perfil mínimo em memória
      return {
        id: u.id, user_id: u.id, email: u.email ?? '', is_active: true, role,
        full_name: (u.user_metadata?.full_name as string | undefined) ?? undefined,
        created_at: u.created_at, updated_at: u.created_at,
      };
    }

    return {
      ...profileData,
      role,
      full_name: profileData.full_name ?? undefined,
      whatsapp: profileData.whatsapp ?? undefined,
      empresa: profileData.empresa ?? undefined,
    };
  }, [toast]);

  useEffect(() => {
    let isMounted = true;

    const apply = async (s: Session | null) => {
      if (!isMounted) {return;}
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        const p = await fetchProfile(s.user);
        if (isMounted) {setProfile(p);}
      } else {
        setProfile(null);
      }
      if (isMounted) {setLoading(false);}
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      // Não aguardar chamadas ao Supabase dentro do callback (evita deadlock)
      setTimeout(() => { void apply(s); }, 0);
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => apply(s)).catch(() => isMounted && setLoading(false));

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  // Sincroniza logout entre abas
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') {return;}
    const ch = new BroadcastChannel(LOGOUT_CHANNEL);
    ch.onmessage = (ev) => {
      if (ev.data === 'logout') {
        setSession(null);
        setUser(null);
        setProfile(null);
      }
    };
    return () => ch.close();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      toast({ title: 'Erro no login', description: traduzirErro(error.message), variant: 'destructive' });
    } else {
      toast({ title: 'Login realizado', description: 'Bem-vindo de volta!' });
    }
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string, whatsapp?: string, empresa?: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { full_name: fullName, whatsapp, empresa },
      },
    });
    if (error) {
      toast({ title: 'Erro no cadastro', description: traduzirErro(error.message), variant: 'destructive' });
    } else {
      toast({ title: 'Cadastro realizado', description: 'Verifique seu email para confirmar a conta.' });
    }
    return { error };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast({ title: 'Erro ao sair', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Logout realizado', description: 'Até logo!' });
      try {
        const ch = new BroadcastChannel(LOGOUT_CHANNEL);
        ch.postMessage('logout');
        ch.close();
      } catch { /* navegador sem BroadcastChannel */ }
    }
    return { error };
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast({ title: 'Erro na recuperação', description: traduzirErro(error.message), variant: 'destructive' });
    } else {
      toast({ title: 'Email enviado', description: 'Verifique seu email para redefinir a senha.' });
    }
    return { error };
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      toast({ title: 'Erro ao alterar senha', description: traduzirErro(error.message), variant: 'destructive' });
    } else {
      toast({ title: 'Senha alterada', description: 'Sua nova senha já está ativa.' });
    }
    return { error };
  };

  const isAdmin = () => Boolean(profile?.role === 'admin' && profile.is_active);

  const refreshProfile = async () => {
    if (user) {setProfile(await fetchProfile(user));}
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, signIn, signUp, signOut, resetPassword, updatePassword, isAdmin, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) {throw new Error('useAuth must be used within an AuthProvider');}
  return ctx;
}

function traduzirErro(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) {return 'Email ou senha inválidos.';}
  if (m.includes('email not confirmed')) {return 'Confirme seu email antes de entrar.';}
  if (m.includes('user already registered')) {return 'Este email já está cadastrado.';}
  if (m.includes('password should be at least')) {return 'A senha deve ter pelo menos 6 caracteres.';}
  if (m.includes('rate limit')) {return 'Muitas tentativas. Aguarde alguns minutos.';}
  return msg;
}
