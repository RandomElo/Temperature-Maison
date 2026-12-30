import type { Colors } from '../types';

export const PALETTES: Record<'light' | 'dark', Colors> = {
    light: {
        bg: '#EEF1F0',
        surface: '#FFFFFF',
        surface2: '#F5F7F6',
        ink: '#16201D',
        muted: '#5B6B65',
        line: '#D9E0DD',
        temp: '#C24E22',
        hum: '#1E7A8C',
        good: '#2E8B57',
        warn: '#C79A1E',
    },
    dark: {
        bg: '#0D1210',
        surface: '#161F1C',
        surface2: '#1B2521',
        ink: '#E7EDE9',
        muted: '#8CA098',
        line: '#28332F',
        temp: '#F0824A',
        hum: '#54C6DA',
        good: '#4FBE85',
        warn: '#E0B84C',
    },
};
