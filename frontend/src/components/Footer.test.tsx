import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import { describe, expect, it } from 'vitest';
import Footer from './Footer';

describe('Footer', () => {
  it('renders copyright and external contact links', () => {
    render(<Footer />);
    expect(screen.getByText(/Kaunain Ahmad/i)).toBeInTheDocument();
    expect(screen.getByLabelText('GitHub')).toHaveAttribute('href', 'https://github.com/kaunain');
    expect(screen.getByLabelText('LinkedIn')).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/kaunain-ahmad/'
    );
    expect(screen.getByLabelText('Email')).toHaveAttribute('href', 'mailto:kau9.ahmad@gmail.com');
  });
});
