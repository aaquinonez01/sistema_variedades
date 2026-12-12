'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { authClient } from '@/lib/auth-client';

export function FormularioLogin({ aviso }: { aviso?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | undefined>(aviso);
  const [enviando, iniciar] = useTransition();

  function enviar(formulario: FormData) {
    setError(undefined);
    iniciar(async () => {
      const { error } = await authClient.signIn.username({
        username: String(formulario.get('usuario') ?? '')
          .trim()
          .toLowerCase(),
        password: String(formulario.get('clave') ?? ''),
      });
      if (error) {
        setError('Usuario o contraseña incorrectos');
        return;
      }
      // El panel nunca se cargó sin sesión, así que llega fresco: no hace falta refresh().
      router.replace('/');
    });
  }

  return (
    <form action={enviar} className="space-y-5">
      <Campo etiqueta="Usuario" name="usuario" autoComplete="username" autoFocus required />
      <Campo
        etiqueta="Contraseña"
        name="clave"
        type="password"
        autoComplete="current-password"
        required
      />
      {error ? (
        <p
          role="alert"
          className="bg-saldo-suave text-saldo rounded-lg px-3 py-2 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}
      <Boton type="submit" tamano="lg" className="w-full" disabled={enviando}>
        {enviando ? 'Entrando…' : 'Entrar'}
      </Boton>
    </form>
  );
}
