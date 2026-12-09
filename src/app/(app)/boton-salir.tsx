'use client';

import { useRouter } from 'next/navigation';
import { Boton } from '@/components/ui/boton';
import { authClient } from '@/lib/auth-client';

export function BotonSalir() {
  const router = useRouter();
  return (
    <Boton
      variante="fantasma"
      onClick={async () => {
        await authClient.signOut();
        router.replace('/login');
        router.refresh();
      }}
    >
      Salir
    </Boton>
  );
}
