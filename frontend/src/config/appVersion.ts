declare const __APP_VERSION__: string;

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

const major = APP_VERSION.split('.')[0] || '1';
export const APP_VERSION_LABEL = `Version ${major}`;
