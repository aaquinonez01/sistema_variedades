'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';

export function BotonSalir() {
  const router = useRouter();
  return (
    <button
      type="button"
      title="Salir"
      className="grid size-9 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
      onClick={async () => {
        await authClient.signOut();
        router.replace('/login');
        router.refresh();
      }}
    >
      <LogOut aria-hidden className="size-[18px]" />
      <span className="sr-only">Salir</span>
    </button>
  );
}
