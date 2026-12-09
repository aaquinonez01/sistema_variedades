// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Campo } from './campo';

describe('Campo', () => {
  it('asocia la etiqueta con el input', () => {
    render(<Campo etiqueta="Nombre del cliente" name="nombre" />);
    expect(screen.getByLabelText('Nombre del cliente')).toHaveAttribute('name', 'nombre');
  });

  it('muestra el error y marca el input como inválido', () => {
    render(<Campo etiqueta="Celular" name="celular" error="El celular es obligatorio" />);
    const input = screen.getByLabelText('Celular');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('El celular es obligatorio');
  });
});
