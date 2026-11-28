import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../icons.tsx', () => ({
  AppIcon: ({ name }: { name: string }) => <span data-icon={name} />,
}));

vi.mock('@m3e/react/bottom-sheet', () => ({
  M3eBottomSheet: ({
    children,
  }: {
    children?: ReactNode;
    onClosed?: () => void;
  }) => <div data-testid="bottom-sheet">{children}</div>,
}));

vi.mock('@m3e/react/button', () => ({
  M3eButton: ({
    children,
    href,
    target,
    rel,
    onClick,
  }: {
    children?: ReactNode;
    href?: string;
    target?: string;
    rel?: string;
    onClick?: () => void;
  }) =>
    href ? (
      <a href={href} target={target} rel={rel}>
        {children}
      </a>
    ) : (
      <button type="button" onClick={onClick}>
        {children}
      </button>
    ),
}));

vi.mock('@m3e/react/card', () => ({
  M3eCard: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@m3e/react/divider', () => ({
  M3eDivider: () => <hr />,
}));

vi.mock('@m3e/react/heading', () => ({
  M3eHeading: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock('@m3e/react/icon-button', () => ({
  M3eIconButton: ({
    children,
    onClick,
    'aria-label': ariaLabel,
  }: {
    children?: ReactNode;
    onClick?: () => void;
    'aria-label'?: string;
  }) => (
    <button type="button" aria-label={ariaLabel} onClick={onClick}>
      {children}
    </button>
  ),
}));

import {
  CONTACT_EMAIL,
  GITHUB_NEW_ISSUE_URL,
  GITHUB_REPO_URL,
  InfoPanel,
} from '../InfoPanel.tsx';

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('InfoPanel', () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
  });

  it('renders nothing when closed', () => {
    const { container } = render(
      <InfoPanel open={false} isLiveMode={false} onClose={vi.fn()} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders site information, GitHub issue link, repo link, and contact email when open on desktop', () => {
    render(<InfoPanel open isLiveMode={false} onClose={vi.fn()} />);

    expect(
      screen.getByRole('complementary', { name: 'Informatie over Laadpaal.io' }),
    ).toBeTruthy();
    expect(screen.getByText('Laadpaal.io')).toBeTruthy();
    expect(screen.getByText('Openbare laadpalen in Nederland')).toBeTruthy();
    expect(
      screen.getByText(/open-source kaart met openbare laadpalen in Nederland/i),
    ).toBeTruthy();

    const issueLink = document.querySelector<HTMLAnchorElement>(
      `a[href="${GITHUB_NEW_ISSUE_URL}"]`,
    );
    expect(issueLink).not.toBeNull();
    expect(issueLink?.textContent).toContain('GitHub issue aanmaken');
    expect(issueLink?.getAttribute('target')).toBe('_blank');
    expect(issueLink?.getAttribute('rel')).toBe('noreferrer');

    const mailLink = document.querySelector<HTMLAnchorElement>(
      `a[href="mailto:${CONTACT_EMAIL}"]`,
    );
    expect(mailLink).not.toBeNull();
    expect(mailLink?.textContent).toContain(CONTACT_EMAIL);

    const repoLink = document.querySelector<HTMLAnchorElement>(
      `a[href="${GITHUB_REPO_URL}"]`,
    );
    expect(repoLink).not.toBeNull();
    expect(repoLink?.getAttribute('target')).toBe('_blank');
    expect(repoLink?.getAttribute('rel')).toBe('noreferrer');

    const citiesLink = document.querySelector<HTMLAnchorElement>('a[href="/laadpalen/"]');
    expect(citiesLink).not.toBeNull();

    const overLink = document.querySelector<HTMLAnchorElement>('a[href="/over/"]');
    expect(overLink).not.toBeNull();
  });

  it('renders inside a bottom sheet on compact viewports', () => {
    mockMatchMedia(true);
    render(<InfoPanel open isLiveMode onClose={vi.fn()} />);

    const sheet = screen.getByTestId('bottom-sheet');
    expect(sheet).toBeTruthy();
    expect(sheet.textContent).toContain('GitHub issue aanmaken');
    expect(sheet.textContent).toContain(CONTACT_EMAIL);
  });

  it('calls onClose when the close button is clicked or Escape is pressed', () => {
    const onClose = vi.fn();
    render(<InfoPanel open isLiveMode onClose={onClose} />);

    const closeBtn = screen.getByRole('button', { name: 'Sluiten' });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
