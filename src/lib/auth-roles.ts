import { createAccessControl } from 'better-auth/plugins/access';
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access';

// Roles del plugin admin de Better Auth. La autorización de negocio vive en permisos.ts;
// aquí solo se decide quién puede usar la API de administración de usuarios.
export const ac = createAccessControl(defaultStatements);

export const rolesAuth = {
  ADMIN: ac.newRole(adminAc.statements),
  ALQUILER: ac.newRole({}),
  DEVOLUCION: ac.newRole({}),
};
