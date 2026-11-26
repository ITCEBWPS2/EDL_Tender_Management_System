import React from 'react';
import { EDL_LOGO } from '../../config/branding';

interface AuthCardHeaderProps {
  /** Optional subtitle shown below the maroon line. When omitted the title
   *  "Tender Management System" is shown. Pass an empty string to suppress
   *  the subtitle row entirely. */
  title?: string;
  className?: string;
}

/**
 * Shared auth-card header used by Login, Forgot-Password and Reset-Password.
 *
 * Layout (top → bottom):
 *   1. EDL logo (image, centered, ~240-275 px wide)
 *   2. Thin maroon line (2 px, #8B0A2B)
 *   3. Heading text – defaults to "Tender Management System"
 *      Pass a custom string for Change Password or custom pages.
 */
export const AuthCardHeader: React.FC<AuthCardHeaderProps> = ({
  title = 'Tender Management System',
  className = ''
}) => {
  return (
    <div className={`flex flex-col items-center text-center pt-2 ${className}`}>
      {/* 1. EDL Logo: centered, 72-80% of card width (~300-340px) */}
      <div className="w-full flex items-center justify-center">
        <img
          src={EDL_LOGO}
          alt="Electricity Distribution Lanka (Pvt) Ltd logo"
          className="w-[80%] max-w-[340px] min-w-[260px] h-auto object-contain select-none"
          style={{ mixBlendMode: 'multiply' }}
        />
      </div>

      {/* 2. Thin maroon divider: 2px #8B0A2B, equal to logo width (~80% / max 340px), 14px above & 14px below */}
      <div
        className="w-[80%] max-w-[340px] min-w-[260px] h-[2px] rounded-full mt-[14px] mb-[14px]"
        style={{ backgroundColor: '#8B0A2B' }}
        aria-hidden="true"
      />

      {/* 3. Heading: bold serif, 26px (22px on mobile), 18px below the line, 28px gap before form */}
      {title !== '' && (
        <h1
          className="font-bold text-[#1a1a1a] tracking-[0.2px] leading-tight text-[22px] sm:text-[26px] whitespace-nowrap mt-1 mb-[28px] px-1"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          {title}
        </h1>
      )}
    </div>
  );
};

export default AuthCardHeader;
