import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('Client Phase 1 Baseline', () => {
  it('renders Tamil Matrimony brand and hero content', () => {
    render(<App />);
    expect(screen.getAllByText('Tamil Matrimony').length).toBeGreaterThan(0);
    expect(screen.getByText('Connecting Hearts, Honouring Tradition')).toBeInTheDocument();
  });
});
