# Guía del servidor (VPS)

Pasos para dejar el sistema funcionando en un VPS Hetzner CX22 (≈ 55 USD/año). Se hace una vez; después cada `push` a `develop` y cada etiqueta `v*` despliegan solos (ver `.github/workflows/publicar.yml`).

## 1. Crear el servidor

1. En Hetzner Cloud: **CX22**, imagen **Ubuntu 24.04**, ubicación más cercana disponible.
2. Agregar tu **clave SSH pública** al crear el servidor (sin contraseña de root).
3. Anotar la IP pública.

## 2. Asegurar el servidor

```bash
ssh root@IP
adduser --disabled-password --gecos "" deploy
usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh

# Solo SSH con clave, sin root
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/; s/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl restart ssh

# Firewall: solo 22, 80 y 443
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

# Actualizaciones de seguridad automáticas
apt update && apt install -y unattended-upgrades && dpkg-reconfigure -f noninteractive unattended-upgrades
```

## 3. Instalar Docker

```bash
curl -fsSL https://get.docker.com | sh
usermod -aG docker deploy
```

## 4. Dominio

- **Inicio (gratis):** crear un subdominio en [duckdns.org](https://www.duckdns.org) (p. ej. `garantias.duckdns.org`) apuntando a la IP. DuckDNS también resuelve `pruebas.garantias.duckdns.org`.
- **Después (dominio propio):** crear registros `A` para `@` y `pruebas` hacia la IP y cambiar `DOMINIO` en `infra/.env`. Caddy obtiene los certificados solo.

## 5. Desplegar

```bash
ssh deploy@IP
mkdir -p ~/registro-garantias && cd ~/registro-garantias
# Copiar desde tu equipo el contenido de infra/ (compose.prod.yml, Caddyfile, initdb/, respaldo/):
#   scp -r infra/* deploy@IP:~/registro-garantias/
mv compose.prod.yml compose.yml
cp .env.example .env && nano .env      # completar todos los valores
# Claves de base: openssl rand -hex 32  (no base64: rompe la URL de conexión)
# Secretos de Better Auth: openssl rand -base64 32

# Si el repositorio en GitHub es privado, iniciar sesión en GHCR con un token de solo lectura de paquetes:
echo TOKEN | docker login ghcr.io -u USUARIO --password-stdin

docker compose up -d
docker compose ps                       # todo debe quedar "healthy"
curl https://DOMINIO/api/salud          # {"ok":true}
```

## 6. Crear el administrador inicial

La base no está expuesta a internet, así que el seed se ejecuta en el servidor, dentro de la red de Docker, con el código del repositorio:

```bash
git clone https://github.com/USUARIO/registro-garantias.git ~/codigo && cd ~/codigo
docker run --rm --network registro-garantias_default -v "$PWD:/app" -w /app \
  -e DATABASE_URL="postgresql://garantias:CLAVE_POSTGRES@db:5432/garantias_prod" \
  -e BETTER_AUTH_SECRET="EL_MISMO_DE_PROD" -e ADMIN_USUARIO=admin -e ADMIN_CLAVE="CLAVE_SEGURA" \
  node:24-alpine sh -c "npm ci && npx prisma db seed"
```

Repetir para pruebas con `postgresql://garantias_dev:CLAVE_POSTGRES_DEV@db:5432/garantias_dev` y `BETTER_AUTH_SECRET_DEV`.

## 7. Secretos en GitHub (para el despliegue automático)

En el repositorio → Settings → Secrets and variables → Actions:

| Secreto | Valor |
|---|---|
| `SSH_HOST` | IP del servidor |
| `SSH_USER` | `deploy` |
| `SSH_KEY` | clave privada SSH exclusiva para despliegues |

Crear los entornos `pruebas` y `produccion` (Settings → Environments); en `produccion` se puede exigir aprobación manual.

## 8. Respaldos

- El contenedor `respaldo` hace un `pg_dump` de producción **todos los días a las 02:00** (hora de Ecuador), guarda la copia en el volumen `respaldos` y, si `RCLONE_DESTINO` está configurado, la sube a Cloudflare R2. Conserva 30 días.
- Respaldo manual: `docker compose exec respaldo respaldar.sh`
- Ver respaldos: `docker compose exec respaldo ls -lh /respaldos`

### Prueba de restauración (hacerla al instalar y luego una vez al mes)

```bash
docker compose exec respaldo sh -c 'ls -1 /respaldos/*.sql.gz | tail -1'
docker compose exec respaldo restaurar.sh /respaldos/<archivo>.sql.gz garantias_prueba_restauracion
docker compose exec respaldo psql -d garantias_prueba_restauracion -c 'select count(*) from "Registro";'
docker compose exec respaldo dropdb garantias_prueba_restauracion
```

`restaurar.sh` nunca escribe sobre `garantias_prod`: siempre restaura en una base nueva.

## 9. Operación diaria

| Tarea | Comando |
|---|---|
| Ver estado | `docker compose ps` |
| Ver logs de producción | `docker compose logs -f app-prod` |
| Reiniciar producción | `docker compose restart app-prod` |
| Actualizar a mano | `docker compose pull app-prod && docker compose up -d app-prod` |
| Espacio en disco | `df -h && docker system df` |
