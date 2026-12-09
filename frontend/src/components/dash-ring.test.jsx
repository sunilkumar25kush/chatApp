import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DashRing } from './dash-ring';
import { Ring } from './ring';

describe('Loading UI Components (DashRing & Ring)', () => {
  it('renders DashRing with accessible status role and animated SVG circles', () => {
    const { container } = render(<DashRing className="size-6" />);
    const svg = screen.getByRole('status', { name: /loading/i });
    expect(svg).toBeInTheDocument();
    expect(svg.querySelectorAll('circle')).toHaveLength(2);
    expect(svg.querySelectorAll('animate').length).toBe(2);
    expect(container.querySelector('animateTransform')).toBeInTheDocument();
  });

  it('renders @loading-ui/ring Ring component cleanly', () => {
    const { container } = render(<Ring className="size-6" />);
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(container.querySelector('path')).toBeInTheDocument();
  });
});
