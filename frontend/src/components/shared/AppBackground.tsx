import React from 'react';
import { APP_BACKGROUND_STYLE } from '../../config/background';

interface AppBackgroundProps {
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Reusable full-screen background container component.
 * Applies the single central background image with dark/blue overlay,
 * responsive scroll attachment on mobile, and fixed attachment on desktop.
 */
export const AppBackground: React.FC<AppBackgroundProps> = ({
  children,
  className = '',
  style = {}
}) => {
  return (
    <div
      style={{ ...APP_BACKGROUND_STYLE, ...style }}
      className={`app-background-cover min-h-screen relative ${className}`}
    >
      {children}
    </div>
  );
};

export default AppBackground;
