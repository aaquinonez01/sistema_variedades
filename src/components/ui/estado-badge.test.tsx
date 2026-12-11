// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EstadoBadge } from './estado-badge';

describe('EstadoBadge', () => {
  it('muestra Guardado con el color ámbar', () => {
    render(<EstadoBadge estado="GUARDADO" />);
    expect(screen.getByText('Guardado').closest('[data-estado]')).toHaveClass('bg-guardado-suave');
  });

  it('muestra Retirado con el color verde', () => {
    render(<EstadoBadge estado="RETIRADO" />);
    expect(screen.getByText('Retirado').closest('[data-estado]')).toHaveClass('bg-retirado-suave');
  });
});
