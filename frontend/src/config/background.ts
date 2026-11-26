/**
 * Central Background Image Configuration
 *
 * Single source of truth for the site-wide application background image.
 * Uses optimized tender-background.webp (with tender-background.png fallback)
 * created from the new EDL tender management artwork.
 */
import tenderBackgroundWebp from '../assets/tender-background.webp';
import tenderBackgroundPng from '../assets/tender-background.png';
import mainBackgroundPng from '../assets/background.png';

export const APP_BACKGROUND_WEBP = tenderBackgroundWebp;
export const APP_BACKGROUND_PNG = tenderBackgroundPng;
export const APP_BACKGROUND_IMAGE = tenderBackgroundWebp;
export const MAIN_BACKGROUND_PNG = mainBackgroundPng;

/**
 * Standard CSS style object for pages and layouts using the site background.
 * Matches:
 *  - backgroundSize: cover
 *  - backgroundPosition: center (mobile: 30% center handled in responsive CSS)
 *  - backgroundRepeat: no-repeat
 *  - backgroundAttachment: fixed
 *  - minHeight: 100vh
 *  - NO dark overlay to preserve natural bright blue gradient colors.
 */
export const APP_BACKGROUND_STYLE: React.CSSProperties = {
  backgroundImage: `url(${APP_BACKGROUND_IMAGE})`,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat',
  backgroundAttachment: 'fixed',
  backgroundColor: '#0a4cb5',
  minHeight: '100vh'
};

/**
 * Specific style object for Welcome Page matching the sunset / power towers artwork.
 */
export const WELCOME_BACKGROUND_STYLE: React.CSSProperties = {
  backgroundImage: `url(${MAIN_BACKGROUND_PNG})`,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundRepeat: 'no-repeat',
  minHeight: '100vh',
  backgroundColor: '#0a4cb5'
};
