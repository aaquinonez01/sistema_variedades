'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Selector } from '@/components/ui/selector';
import { nombreDeRol, ROLES } from '@/lib/permisos';
import { accionCrearUsuario } from '../acciones';

const opcionesRol = ROLES.map((r) => ({ valor: r, texto: nombreDeRol[r] }));

export function FormularioUsuario() {
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string>();
  const [creado, setCreado] = useState<string>();
  const [ocupado, iniciar] = useTransition();

  function enviar(datos: FormData) {
    setError(undefined);
    setCreado(undefined);
    iniciar(async () => {
      const usuario = String(datos.get('usuario') ?? '');
      const r = await accionCrearUsuario({
        nombre: String(datos.get('nombre') ?? ''),
        usuario,
        clave: String(datos.get('clave') ?? ''),
        rol: String(datos.get('rol') ?? ''),
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      formulario.current?.reset();
      setCreado(
        `Usuario "${usuario.trim().toLowerCase()}" creado. Entrégale su contraseña en persona.`,
      );
      router.refresh();
    });
  }

  return (
    <form
      ref={formulario}
      action={enviar}
      data-testid="nuevo-usuario"
      className="bg-superficie border-borde/70 space-y-4 rounded-2xl border p-6 shadow-[0_10px_30px_-18px_rgb(31_27_22/0.35)]"
    >
      <h2 className="text-lg font-semibold">Nuevo usuario</h2>
      <Campo etiqueta="Nombre" name="nombre" placeholder="Nombre y apellido" required />
      <Campo
        etiqueta="Usuario"
        name="usuario"
        autoComplete="off"
        ayuda="Sin espacios ni tildes. Ej.: maria.lopez"
        required
      />
      <Campo
        etiqueta="Contraseña"
        name="clave"
        type="password"
        autoComplete="new-password"
        ayuda="Mínimo 8 caracteres"
        required
      />
      <Selector etiqueta="Rol" name="rol" opciones={opcionesRol} defaultValue="ALQUILER" />
      {error ? (
        <p
          role="alert"
          className="bg-saldo-suave text-saldo rounded-lg px-3 py-2 text-sm font-medium"
        >
          {error}
        </p>
      ) : null}
      {creado ? (
        <p
          role="status"
          className="bg-retirado-suave text-retirado rounded-lg px-3 py-2 text-sm font-medium"
        >
          {creado}
        </p>
      ) : null}
      <Boton type="submit" className="w-full" disabled={ocupado}>
        Crear usuario
      </Boton>
    </form>
  );
}
