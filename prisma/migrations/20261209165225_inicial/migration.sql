-- CreateEnum
CREATE TYPE "Etapa" AS ENUM ('ALQUILER', 'RETIRO', 'DEVOLUCION');

-- CreateEnum
CREATE TYPE "TipoGarantia" AS ENUM ('CEDULA', 'LICENCIA', 'CERT_VOTACION', 'PASAPORTE', 'NINGUNO');

-- CreateEnum
CREATE TYPE "EstadoDocumento" AS ENUM ('GUARDADO', 'RETIRADO');

-- CreateEnum
CREATE TYPE "OrigenRegistro" AS ENUM ('PAGINA', 'EXCEL');

-- CreateTable
CREATE TABLE "Registro" (
    "id" SERIAL NOT NULL,
    "ticketAlquiler" TEXT NOT NULL,
    "ticketRetiro" TEXT,
    "etapa" "Etapa" NOT NULL DEFAULT 'ALQUILER',
    "esApartado" BOOLEAN NOT NULL DEFAULT false,
    "tipoGarantia" "TipoGarantia" NOT NULL,
    "numeroDocumento" TEXT,
    "nombreCliente" TEXT NOT NULL,
    "celular" TEXT NOT NULL,
    "descripcionAlquiler" TEXT NOT NULL,
    "numeroPrendas" INTEGER NOT NULL,
    "valorTotal" DECIMAL(10,2) NOT NULL,
    "valorRecibido" DECIMAL(10,2) NOT NULL,
    "fechaApartado" DATE,
    "fechaAlquiler" DATE NOT NULL,
    "fechaDevolucionAcordada" DATE,
    "fechaRetiroDisfraz" TIMESTAMP(3),
    "estadoDocumento" "EstadoDocumento" NOT NULL DEFAULT 'GUARDADO',
    "fechaRetiroDocumento" TIMESTAMP(3),
    "observacion" TEXT,
    "origen" "OrigenRegistro" NOT NULL DEFAULT 'PAGINA',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,

    CONSTRAINT "Registro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bitacora" (
    "id" SERIAL NOT NULL,
    "registroId" INTEGER NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "cambios" JSONB NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bitacora_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Registro_ticketAlquiler_idx" ON "Registro"("ticketAlquiler");

-- CreateIndex
CREATE INDEX "Registro_ticketRetiro_idx" ON "Registro"("ticketRetiro");

-- CreateIndex
CREATE INDEX "Registro_numeroDocumento_idx" ON "Registro"("numeroDocumento");

-- CreateIndex
CREATE INDEX "Registro_estadoDocumento_fechaDevolucionAcordada_idx" ON "Registro"("estadoDocumento", "fechaDevolucionAcordada");

-- CreateIndex
CREATE INDEX "Bitacora_registroId_idx" ON "Bitacora"("registroId");

-- AddForeignKey
ALTER TABLE "Bitacora" ADD CONSTRAINT "Bitacora_registroId_fkey" FOREIGN KEY ("registroId") REFERENCES "Registro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
