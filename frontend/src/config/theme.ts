/**
 * Shared Brand Design Tokens & Theme Configuration
 *
 * Single source of truth for the corporate EDL brand palette.
 */
export const BRAND_THEME = {
  maroon: '#8B0A2B',
  maroonDark: '#6B0720',
  maroonLight: '#A50D32',
  gold: '#F5B700',
  goldSoft: '#FFE08A',
  cream: '#FFF6E5',
  sidebarBg: 'linear-gradient(180deg, #6B0720 0%, #8B0A2B 60%, #5A0519 100%)',
  sidebarText: 'rgba(255, 255, 255, 0.88)',
  sidebarActiveBg: 'linear-gradient(90deg, #F5B700, #FFD24D)',
  sidebarActiveText: '#5A0519',
  buttonPrimary: 'linear-gradient(135deg, #8B0A2B 0%, #A50D32 100%)',
  buttonPrimaryHover: 'linear-gradient(135deg, #A50D32 0%, #B8143C 100%)',
} as const;

export default BRAND_THEME;
