import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, LogOut } from 'lucide-react';

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

function Tela({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-surface flex items-center justify-center p-4">
      <Card className="financial-card p-4 sm:p-6 max-w-md">
        <CardContent className="flex flex-col items-center space-y-3 text-center">{children}</CardContent>
      </Card>
    </div>
  );
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { user, profile, loading, signOut } = useAuth();
  const location = useLocation();

  if (loading || (user && !profile)) {
    return (
      <Tela>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        <p className="text-muted-foreground">Verificando permissões...</p>
      </Tela>
    );
  }

  if (!user || !profile) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  if (!profile.is_active) {
    return (
      <Tela>
        <Shield className="h-12 w-12 text-destructive" />
        <h3 className="text-lg font-semibold">Conta Desativada</h3>
        <p className="text-muted-foreground">Sua conta foi desativada. Entre em contato com o administrador.</p>
        <Button variant="outline" className="mt-4" onClick={() => signOut()}>
          <LogOut className="mr-2 h-4 w-4" /> Sair da Conta
        </Button>
      </Tela>
    );
  }

  if (requireAdmin && profile.role !== 'admin') {
    return (
      <Tela>
        <Shield className="h-12 w-12 text-warning" />
        <h3 className="text-lg font-semibold">Acesso Restrito</h3>
        <p className="text-muted-foreground">Você precisa de permissões de administrador para acessar esta área.</p>
      </Tela>
    );
  }

  return <>{children}</>;
}
