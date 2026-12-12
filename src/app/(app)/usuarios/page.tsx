import { Suspense } from 'react';
import { EncabezadoPagina } from '@/components/ui/encabezado-pagina';
import { BotonAcceso } from '@/features/usuarios/componentes/boton-acceso';
import { CambiarClave } from '@/features/usuarios/componentes/cambiar-clave';
import { FormularioUsuario } from '@/features/usuarios/componentes/formulario-usuario';
import { listarUsuarios } from '@/features/usuarios/gestion-usuarios';
import { formatearFecha } from '@/lib/fecha';
import { nombreDeRol, puede } from '@/lib/permisos';
import { usuarioActualORedirigir } from '@/lib/sesion';

export const metadata = { title: 'Usuarios · Registro de Garantías' };

async function Contenido() {
  const yo = await usuarioActualORedirigir();
  if (!puede(yo.rol, 'gestionarUsuarios')) {
    return (
      <p role="alert" className="bg-saldo-suave text-saldo rounded-xl px-4 py-3 font-medium">
        Solo el administrador puede gestionar usuarios.
      </p>
    );
  }
  const usuarios = await listarUsuarios();
  const activos = usuarios.filter((u) => u.activo).length;

  return (
    <>
      <EncabezadoPagina
        migas={[{ texto: 'Panel', href: '/' }, { texto: 'Usuarios' }]}
        titulo="Usuarios"
        descripcion={`${activos} con acceso. Si alguien olvida su clave, ponle una nueva con «Cambiar clave». Desactivar quita el acceso al instante y conserva su historial.`}
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <section className="space-y-4">
          <ul className="bg-superficie border-borde/70 divide-borde/70 divide-y rounded-2xl border">
            {usuarios.map((u) => (
              <li
                key={u.id}
                data-testid={`usuario-${u.usuario}`}
                className={`flex flex-wrap items-center gap-4 px-5 py-4 ${u.activo ? '' : 'opacity-60'}`}
              >
                <span className="bg-marca-suave text-marca grid size-10 shrink-0 place-items-center rounded-full font-bold">
                  {u.nombre.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{u.nombre}</p>
                  <p className="text-tinta-tenue truncate text-sm">
                    <span className="font-mono">{u.usuario}</span> ·{' '}
                    {u.rol ? nombreDeRol[u.rol] : 'Sin rol'} · desde {formatearFecha(u.creado)}
                  </p>
                </div>
                {u.activo ? null : (
                  <span className="bg-papel-hondo text-tinta-suave rounded-full px-2.5 py-1 text-xs font-semibold">
                    Desactivado
                  </span>
                )}
                {u.id === yo.id ? null : <CambiarClave id={u.id} nombre={u.nombre} />}
                <BotonAcceso id={u.id} activo={u.activo} esUnoMismo={u.id === yo.id} />
              </li>
            ))}
          </ul>
        </section>
        <aside>
          <FormularioUsuario />
        </aside>
      </div>
    </>
  );
}

export default function Usuarios() {
  return (
    <Suspense fallback={<div className="bg-papel-hondo h-96 animate-pulse rounded-2xl" />}>
      <Contenido />
    </Suspense>
  );
}
