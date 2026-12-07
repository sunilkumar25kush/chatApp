import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFound from './NotFound';

describe('NotFound (404 Page)', () => {
  it('renders the architectural 404 layout, pixel zero SVG, copy, and home CTA', () => {
    const { container } = render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /are you/i })).toBeInTheDocument();
    expect(screen.getByText('lost?')).toBeInTheDocument();
    expect(screen.getAllByText('4')).toHaveLength(2);
    expect(container.querySelector('.notfound-zero-svg')).toBeInTheDocument();
    expect(container.querySelector('.notfound-zero-dot')).toBeInTheDocument();
    expect(screen.getByText(/the page you were/i)).toBeInTheDocument();
    expect(screen.getByText(/looking for is not found\./i)).toBeInTheDocument();

    const homeLink = screen.getByRole('link', { name: /go back home/i });
    expect(homeLink).toBeInTheDocument();
    expect(homeLink).toHaveAttribute('href', '/');
  });

  it('sets an informative document title while mounted', () => {
    render(
      <MemoryRouter>
        <NotFound />
      </MemoryRouter>
    );

    expect(document.title).toContain('404');
  });
});
