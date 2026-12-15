import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import {
  getSidebarOpeningSheetItems,
  getSelectableOpeningSheetItems,
} from '../config/openingSheetMenu';
import { getSection2DropdownEntries } from '../config/openingSheetRegistry';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'u-1',
      name: 'Clerk One',
      role: 'clerk1',
    },
  }),
}));

describe('Clerk Sidebar unified Opening Sheets menu', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('defines the unified 11 Opening Sheets items matching Section 2 dropdown template options 1-to-1', () => {
    const sidebarItems = getSidebarOpeningSheetItems();
    expect(sidebarItems.map((i) => i.menuLabel)).toEqual([
      'Building Rental',
      'Vehicle Hiring',
      'Security Services',
      'Janitorial Services',
      'Canteen Services',
      'Civil Works',
      'Material 1',
      'Material 2',
      'IT Equipment',
      'Poles Supply',
      'Unserviceable Items',
    ]);

    const dropdownTemplateKeys = getSection2DropdownEntries()
      .filter((e) => e.hasTemplate)
      .map((e) => e.key);
    expect(sidebarItems.map((i) => i.templateKey)).toEqual(dropdownTemplateKeys);

    const selectable = getSelectableOpeningSheetItems();
    expect(selectable.some((i) => i.templateKey === 'circuit_breakers')).toBe(true);
    expect(selectable.some((i) => i.templateKey === 'bolts_nuts')).toBe(true);
  });

  it('renders all 11 unified Opening Sheets items in order in the Sidebar', () => {
    render(
      <MemoryRouter initialEntries={['/clerk/clerk1/dashboard']}>
        <Sidebar isOpen={true} setIsOpen={() => {}} />
      </MemoryRouter>
    );

    const expectedLabels = [
      'Building Rental',
      'Vehicle Hiring',
      'Security Services',
      'Janitorial Services',
      'Canteen Services',
      'Civil Works',
      'Material 1',
      'Material 2',
      'IT Equipment',
      'Poles Supply',
      'Unserviceable Items',
    ];

    const links = screen.getAllByRole('link');
    const openingSheetLinks = links.filter((link) =>
      expectedLabels.includes(link.textContent?.trim() || '')
    );

    expect(openingSheetLinks.map((l) => l.textContent?.trim())).toEqual(expectedLabels);
  });

  it('highlights matching sidebar items across canonical keys, legacy aliases, and slugs', () => {
    const cases: Array<{ url: string; expectedActive: string | null }> = [
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=security_services', expectedActive: 'Security Services' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=canteen_services', expectedActive: 'Canteen Services' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=Canteen', expectedActive: 'Canteen Services' },
      { url: '/clerk/clerk1/opening-sheets/canteen-services', expectedActive: 'Canteen Services' },
      { url: '/clerk/clerk1/opening-sheets/material-1', expectedActive: 'Material 1' },
      { url: '/clerk/clerk1/opening-sheets/material-2', expectedActive: 'Material 2' },
      { url: '/clerk/clerk1/opening-sheets/unserviceable-items', expectedActive: 'Unserviceable Items' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=civil', expectedActive: 'Civil Works' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=it_related_items', expectedActive: 'IT Equipment' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=circuit_breakers', expectedActive: 'Material 1' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=bolts_nuts', expectedActive: 'Material 2' },
    ];

    for (const { url, expectedActive } of cases) {
      const { unmount } = render(
        <MemoryRouter initialEntries={[url]}>
          <Sidebar isOpen={true} setIsOpen={() => {}} />
        </MemoryRouter>
      );

      const activeLinks = screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map((link) => link.textContent?.trim());

      if (expectedActive) {
        expect(activeLinks).toEqual([expectedActive]);
      } else {
        expect(activeLinks).toEqual([]);
      }
      unmount();
    }
  });

  it('allows collapsing and re-expanding the Opening Sheets group', () => {
    render(
      <MemoryRouter initialEntries={['/clerk/clerk1/dashboard']}>
        <Sidebar isOpen={true} setIsOpen={() => {}} />
      </MemoryRouter>
    );

    const toggleButton = screen.getByRole('button', { name: 'Opening Sheets menu' });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Building Rental')).toBeInTheDocument();

    fireEvent.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Building Rental')).not.toBeInTheDocument();

    fireEvent.click(toggleButton);
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Building Rental')).toBeInTheDocument();
  });
});
