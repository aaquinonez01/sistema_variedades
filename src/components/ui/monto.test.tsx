// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Monto } from './monto';

describe('Monto', () => {
  it('formatea en dólares con dos decimales', () => {
    render(<Monto valor={10} />);
    expect(screen.getByText('$10.00')).toBeInTheDocument();
  });

  it('resalta un saldo pendiente', () => {
    render(<Monto valor={10} resaltarSiPositivo />);
    expect(screen.getByText('$10.00')).toHaveClass('text-saldo');
  });

  it('no resalta un saldo en cero', () => {
    render(<Monto valor={0} resaltarSiPositivo />);
    expect(screen.getByText('$0.00')).not.toHaveClass('text-saldo');
  });
});
