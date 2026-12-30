"use no memo";

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

const PALETTES = {
    light: { bg: '#FFFFFF', ink: '#16201D', muted: '#5B6B65', line: '#D9E0DD', temp: '#C24E22', hum: '#1E7A8C' },
    dark: { bg: '#161F1C', ink: '#E7EDE9', muted: '#8CA098', line: '#28332F', temp: '#F0824A', hum: '#54C6DA' },
} as const;

type Props = { roomName: string; temperature: number | null; humidity: number | null; theme?: keyof typeof PALETTES; lastUpdate?: Date };

function formatTime(date?: Date) {
    const d = date ? new Date(date) : new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
}

export function PieceWidget({ roomName, temperature, humidity, theme = 'light', lastUpdate }: Props) {
    const p = PALETTES[theme];

    return (
        <FlexWidget
            style={{
                height: 'match_parent',
                width: 'match_parent',
                backgroundColor: p.bg,
                borderRadius: 16,
                padding: 10,
                flexDirection: 'column',
                justifyContent: 'space-between',
            }}
            clickAction="OPEN_APP"
        >
            <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 'match_parent' }}>
                <TextWidget
                    text={roomName.toUpperCase()}
                    style={{ fontSize: 12, fontWeight: '600', color: p.muted, letterSpacing: 1 }}
                />
                <FlexWidget
                    style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: p.line, justifyContent: 'center', alignItems: 'center' }}
                    clickAction="REFRESH"
                >
                    <TextWidget text="↻" style={{ fontSize: 14, fontWeight: '700', color: p.ink }} />
                </FlexWidget>
            </FlexWidget>

            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TextWidget
                    text={temperature != null ? temperature.toFixed(1) : '--'}
                    style={{ fontSize: 40, fontWeight: '700', color: p.temp }}
                />
                <TextWidget text="°C" style={{ fontSize: 16, fontWeight: '500', color: p.temp, marginTop: 6 }} />
            </FlexWidget>

            <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 'match_parent' }}>
                <TextWidget
                    text={humidity != null ? `${Math.round(humidity)}% humidité` : 'humidité --'}
                    style={{ fontSize: 12, fontWeight: '500', color: p.hum }}
                />
                <TextWidget text={`MàJ ${formatTime(lastUpdate)}`} style={{ fontSize: 10, fontWeight: '400', color: p.muted }} />
            </FlexWidget>
        </FlexWidget>
    );
}