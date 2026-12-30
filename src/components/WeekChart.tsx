import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { bornes } from '../utils/weather';
import useScrub from '../hooks/useScrub';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import type { Colors, DaySeries } from '../types';

// Une couleur par jour, le plus récent en premier (épais).
const DAY_COLORS = ['#E4572E', '#F3A712', '#76B041', '#2BB5A5', '#3A86FF', '#8E6CEF', '#D6409F'];

const PAD_L = 34, PAD_R = 10, PAD_T = 10, PAD_B = 22, HEIGHT = 200;

function dayLabel(d: Date) {
    return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }).replace('.', '');
}

// series : [{ date, values: [24 moyennes horaires ou null] }], du plus ancien au plus récent
function drawCurves(series: DaySeries[], width: number, colors: Colors) {
    const all = series.flatMap((s) => s.values).filter((v): v is number => v != null);
    if (all.length === 0) return null;
    const { min, max } = bornes(all);
    const yMin = Math.floor(min - 0.5);
    const yMax = Math.ceil(max + 0.5);
    const plotW = width - PAD_L - PAD_R;
    const plotH = HEIGHT - PAD_T - PAD_B;
    const x = (h: number) => PAD_L + (h * plotW) / 23;
    const y = (v: number) => PAD_T + plotH * (1 - (v - yMin) / (yMax - yMin));
    const ticks = [0, 1, 2, 3].map((i) => yMin + ((yMax - yMin) * i) / 3);
    // Du plus ancien au plus récent : le plus récent est dessiné par-dessus
    const ordered = series.map((s, i) => ({ ...s, color: DAY_COLORS[series.length - 1 - i], recent: i === series.length - 1 }));
    const svg = (
        <Svg width={width} height={HEIGHT}>
            {ticks.map((t, i) => (
                <React.Fragment key={i}>
                    <Line x1={PAD_L} x2={width - PAD_R} y1={y(t)} y2={y(t)} stroke={colors.line} strokeWidth="1" />
                    <SvgText x={PAD_L - 6} y={y(t) + 4} fontSize="11" fill={colors.muted} textAnchor="end">
                        {`${String(Math.round(t * 10) / 10).replace('.', ',')}°`}
                    </SvgText>
                </React.Fragment>
            ))}
            {[0, 6, 12, 18, 23].map((h) => (
                <SvgText key={h} x={x(h)} y={HEIGHT - 6} fontSize="11" fill={colors.muted} textAnchor="middle">
                    {`${h} h`}
                </SvgText>
            ))}
            {ordered.map((s) => {
                let d = '';
                let dots = '';
                let prev = false;
                const r = s.recent ? 3 : 2;
                s.values.forEach((v, h) => {
                    if (v == null) { prev = false; return; }
                    d += `${prev ? 'L' : 'M'}${x(h)} ${y(v)} `;
                    dots += `M${x(h) - r} ${y(v)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
                    prev = true;
                });
                return (
                    <React.Fragment key={s.date.toISOString()}>
                        <Path d={d} stroke={s.color} strokeWidth={s.recent ? 3 : 1.6} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={s.recent ? 1 : 0.85} />
                        <Path d={dots} fill={s.color} />
                    </React.Fragment>
                );
            })}
        </Svg>
    );
    return { svg, ordered, x, y, plotH };
}

export default React.memo(function WeekChart({ series, width, colors }: { series: DaySeries[]; width: number; colors: Colors }) {
    const plotW = width - PAD_L - PAD_R;
    const [hour, gesture] = useScrub((tx) => Math.max(0, Math.min(23, Math.round(((tx - PAD_L) * 23) / plotW))));
    // Courbes calculées une seule fois par jeu de données, pas à chaque mouvement du doigt
    const chart = useMemo(() => drawCurves(series, width, colors), [series, width, colors]);

    if (!chart) {
        return <Text style={{ color: colors.muted, textAlign: 'center', paddingVertical: 30 }}>Aucune donnée</Text>;
    }
    const { svg, ordered, x, y, plotH } = chart;

    return (
        <View>
            <GestureDetector gesture={gesture}>
                <View style={{ width, height: HEIGHT }} collapsable={false}>
                    {svg}
                    {hour != null && (
                        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height: HEIGHT }}>
                            <View style={{ position: 'absolute', left: x(hour), top: PAD_T, width: 1, height: plotH, backgroundColor: colors.muted }} />
                            {ordered.map((s) => s.values[hour] == null ? null : (
                                <View key={s.date.toISOString()} style={{ position: 'absolute', left: x(hour) - 5.5, top: y(s.values[hour] as number) - 5.5, width: 11, height: 11, borderRadius: 6, borderWidth: 2.5, borderColor: s.color, backgroundColor: colors.surface }} />
                            ))}
                        </View>
                    )}
                </View>
            </GestureDetector>

            <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 13, marginTop: 8, minHeight: 18 }}>
                {hour != null ? `${hour} h` : ' '}
            </Text>

            {/* Légende : un jour par puce, la valeur de l'heure choisie s'affiche dedans */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                {[...ordered].reverse().map((s) => {
                    const v = hour != null ? s.values[hour] : null;
                    return (
                        <View key={s.date.toISOString()} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surface2, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 }}>
                            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: s.color }} />
                            <Text style={{ color: colors.ink, fontSize: 12 }}>{dayLabel(s.date)}</Text>
                            {hour != null && (
                                <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600' }}>
                                    {v == null ? '–' : v.toFixed(1).replace('.', ',') + '°'}
                                </Text>
                            )}
                        </View>
                    );
                })}
            </View>
        </View>
    );
});
