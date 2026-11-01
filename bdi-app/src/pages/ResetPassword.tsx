import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';

export default function ResetPassword() {
  const { updatePassword, user, loading } = useAuth();
  const navigate = useNavigate();
  const [senha, setSenha] = useState('');
  const [confirma, setConfirma] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (senha.length < 6) {return setErro('Senha deve ter pelo menos 6 caracteres');}
    if (senha !== confirma) {return setErro('Senhas não coincidem');}
    setErro('');
    setSalvando(true);
    const { error } = await updatePassword(senha);
    setSalvando(false);
    if (!error) {navigate('/', { replace: true });}
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f4c81] to-[#1469B6] dark:from-background dark:to-background flex items-center justify-center p-4">
      <Card className="financial-card w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center gap-2"><KeyRound className="h-5 w-5" /> Redefinir senha</CardTitle>
          <CardDescription>Defina uma nova senha para sua conta</CardDescription>
        </CardHeader>
        <CardContent>
          {!loading && !user ? (
            <Alert variant="destructive">
              <AlertDescription>Link inválido ou expirado. Solicite uma nova recuperação de senha na tela de login.</AlertDescription>
            </Alert>
          ) : (
            <form onSubmit={enviar} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nova">Nova senha</Label>
                <Input id="nova" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="conf">Confirmar senha</Label>
                <Input id="conf" type="password" value={confirma} onChange={(e) => setConfirma(e.target.value)} />
              </div>
              {erro && <Alert variant="destructive"><AlertDescription>{erro}</AlertDescription></Alert>}
              <Button type="submit" className="w-full" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar nova senha'}</Button>
            </form>
          )}
          <Button variant="link" className="w-full mt-2" onClick={() => navigate('/auth')}>Voltar ao login</Button>
        </CardContent>
      </Card>
    </div>
  );
}
