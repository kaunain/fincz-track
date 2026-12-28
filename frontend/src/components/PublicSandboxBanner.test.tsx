import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import { describe, expect, it } from 'vitest';
import PublicSandboxBanner from './PublicSandboxBanner';

describe('PublicSandboxBanner', () => {
  it('renders public sandbox warning with 24 hours reset notice', () => {
    render(<PublicSandboxBanner />);
    const alert = screen.getByRole('alert');
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveTextContent(/Public Sandbox Notice/i);
    expect(alert).toHaveTextContent(/24 hours/i);
  });
});
