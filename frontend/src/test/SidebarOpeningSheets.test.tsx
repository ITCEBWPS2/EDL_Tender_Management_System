import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import {
  OPENING_SHEET_MENU,
  getSidebarOpeningSheetItems,
  getSelectableOpeningSheetItems,
} from '../config/openingSheetMenu';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'u-1',
      name: 'Clerk One',
      role: 'clerk1',
    },
  }),
}));

describe('Clerk Sidebar flattened Opening Sheets menu', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('defines a flat OPENING_SHEET_MENU with circuit_breakers hidden from sidebar and Materials 2 pointing to bolts_nuts', () => {
    expect(OPENING_SHEET_MENU.some((item) => item.key === 'material_supplies_group')).toBe(false);
    expect(OPENING_SHEET_MENU.every((item) => !('children' in item))).toBe(true);

    const sidebarItems = getSidebarOpeningSheetItems();
    expect(sidebarItems.map((i) => i.menuLabel)).toEqual([
      'Building Rental',
      'Vehicle Hiring',
      'Security',
      'Janitorial',
      'Canteen',
      'Civil',
      'Materials 1',
      'Materials 2',
      'Poles',
      'IT Related Items',
    ]);

    const mat2Item = sidebarItems.find((i) => i.menuLabel === 'Materials 2');
    expect(mat2Item?.templateKey).toBe('bolts_nuts');

    const selectable = getSelectableOpeningSheetItems();
    expect(selectable.some((i) => i.templateKey === 'circuit_breakers' && i.showInSidebar === false)).toBe(true);
    expect(selectable.some((i) => i.templateKey === 'bolts_nuts' && i.showInSidebar !== false)).toBe(true);
  });

  it('renders exact 10 flat items in order and omits Material Supplies, Circuit Breakers, and Bolts & Nuts', () => {
    render(
      <MemoryRouter initialEntries={['/clerk/clerk1/dashboard']}>
        <Sidebar isOpen={true} setIsOpen={() => {}} />
      </MemoryRouter>
    );

    const expectedLabels = [
      'Building Rental',
      'Vehicle Hiring',
      'Security',
      'Janitorial',
      'Canteen',
      'Civil',
      'Materials 1',
      'Materials 2',
      'Poles',
      'IT Related Items',
    ];

    const links = screen.getAllByRole('link');
    const openingSheetLinks = links.filter((link) =>
      expectedLabels.includes(link.textContent?.trim() || '')
    );

    expect(openingSheetLinks.map((l) => l.textContent?.trim())).toEqual(expectedLabels);
    expect(screen.queryByText('Material Supplies')).not.toBeInTheDocument();
    expect(screen.queryByText('Circuit Breakers')).not.toBeInTheDocument();
    expect(screen.queryByText('Bolts & Nuts')).not.toBeInTheDocument();
  });

  it('highlights only matching sidebar items and highlights none for hidden/legacy templates', () => {
    const cases: Array<{ url: string; expectedActive: string | null }> = [
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=security_services', expectedActive: 'Security' },
      { url: '/clerk/clerk1/opening-sheets/material-1', expectedActive: 'Materials 1' },
      { url: '/clerk/clerk1/opening-sheets/material-2', expectedActive: 'Materials 2' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=bolts_nuts', expectedActive: 'Materials 2' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=material_2', expectedActive: 'Materials 2' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=civil', expectedActive: 'Civil' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=it_related_items', expectedActive: 'IT Related Items' },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=circuit_breakers', expectedActive: null },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=material_supply', expectedActive: null },
      { url: '/clerk/clerk1/tenders/t1/opening-sheet?template=unserviceable_items', expectedActive: null },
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
