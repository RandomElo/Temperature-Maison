import React, { memo, useMemo } from 'react';
import { View, Text } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Line, Path, Text as SvgText } from 'react-native-svg';
import { GestureDetector } from 'react-native-gesture-handler';

import { bornes } from '../utils/weather';
import useScrub from '../hooks/useScrub';
import type { Colors, HistoryPoint } from '../types';

type Plot = { x: number; y: number; value: number; time: string };
type Tick = { value: number; y: number };
type CurveProps = { points: Plot[]; ticks: Tick[]; width: number; color: string; unit: string; colors: Colors };
type Props = { history: HistoryPoint[]; field: 'temperature' | 'humidity'; unit: string; color: string; width: number; colors: Colors };

const PAD_L = 40, PAD_R = 14, PAD_T = 10, PAD_B = 22, HEIGHT = 160, TIP_W = 96;

const fr = (v: number) => v.toFixed(1).replace('.', ',');

// Tracé fixe : il n'est pas redessiné quand le doigt bouge
const Curve = memo(function Curve({ points, ticks, width, color, unit, colors }: CurveProps) {
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
    const bottom = HEIGHT - PAD_B;
    const area = `${line}L${points[points.length - 1].x.toFixed(1)} ${bottom}L${points[0].x.toFixed(1)} ${bottom}Z`;
    return (
        <Svg width={width} height={HEIGHT}>
            <Defs>
                <LinearGradient id="fond" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={color} stopOpacity="0.18" />
                    <Stop offset="1" stopColor={color} stopOpacity="0" />
                </LinearGradient>
            </Defs>
            {ticks.map((t, i) => (
                <React.Fragment key={i}>
                    <Line x1={PAD_L} x2={width - PAD_R} y1={t.y} y2={t.y} stroke={colors.line} strokeWidth="1" />
                    <SvgText x={PAD_L - 6} y={t.y + 4} fontSize="11" fill={colors.muted} textAnchor="end">
                        {`${fr(t.value)}${unit === '%' ? '%' : '°'}`}
                    </SvgText>
                </React.Fragment>
            ))}
            {[0, 6, 12, 18, 24].map((h) => (
                <SvgText key={h} x={PAD_L + (h * (width - PAD_L - PAD_R)) / 24} y={HEIGHT - 6} fontSize="11" fill={colors.muted} textAnchor={h === 24 ? 'end' : 'middle'}>
                    {`${h} h`}
                </SvgText>
            ))}
            <Path d={area} fill="url(#fond)" />
            <Path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
    );
});

export default function DayChart({ history, field, unit, color, width, colors }: Props) {
    const { points, ticks } = useMemo(() => {
        const data = history.filter((h) => h[field] != null);
        const values = data.map((h) => h[field] as number);
        const { min, max } = bornes(values);
        const y = (v: number) => PAD_T + (HEIGHT - PAD_T - PAD_B) * (1 - (v - min) / (max - min || 1));
        return {
            points: data.map((h) => {
                const d = new Date(h.timestamp);
                return {
                    x: PAD_L + ((d.getHours() + d.getMinutes() / 60) * (width - PAD_L - PAD_R)) / 24,
                    y: y(h[field] as number),
                    value: h[field] as number,
                    time: d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
                };
            }),
            ticks: data.length ? [0, 1, 2, 3].map((i) => min + ((max - min) * i) / 3).map((v) => ({ value: v, y: y(v) })) : [],
        };
    }, [history, field, width]);

    const [index, gesture] = useScrub((tx) => {
        let best = 0;
        for (let i = 1; i < points.length; i++) {
            if (Math.abs(points[i].x - tx) < Math.abs(points[best].x - tx)) best = i;
        }
        return best;
    });

    if (points.length === 0) {
        return <Text style={{ color: colors.muted, textAlign: 'center', paddingVertical: 30 }}>Aucune donnée</Text>;
    }
    const p = index == null ? null : points[index];

    return (
        <GestureDetector gesture={gesture}>
            <View style={{ width, height: HEIGHT }} collapsable={false}>
                <Curve points={points} ticks={ticks} width={width} color={color} unit={unit} colors={colors} />
                {p && (
                    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height: HEIGHT }}>
                        <View style={{ position: 'absolute', left: p.x, top: PAD_T, height: HEIGHT - PAD_T - PAD_B, width: 1, backgroundColor: colors.muted }} />
                        <View style={{ position: 'absolute', left: p.x - 6, top: p.y - 6, width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: color, backgroundColor: colors.surface }} />
                        <View style={{ position: 'absolute', left: Math.max(0, Math.min(width - TIP_W, p.x - TIP_W / 2)), top: p.y > 70 ? p.y - 56 : p.y + 14, width: TIP_W, paddingVertical: 5, borderRadius: 8, alignItems: 'center', backgroundColor: colors.ink }}>
                            <Text style={{ color: colors.surface, fontWeight: '700', fontSize: 15 }}>{fr(p.value)} {unit}</Text>
                            <Text style={{ color: colors.surface, opacity: 0.75, fontSize: 11 }}>{p.time.replace(':', ' h ')}</Text>
                        </View>
                    </View>
                )}
            </View>
        </GestureDetector>
    );
}
