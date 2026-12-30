import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { bornes, fr } from '../utils/weather';
import type { Colors, HistoryPoint } from '../types';

const ARC = 'M 45.6 154.4 A 77 77 0 1 1 154.4 154.4';
const ARC_LEN = 77 * 1.5 * Math.PI;

export default function Dial({ value, range, history, colors }: { value: number | null; range: { min: number; max: number }; history: HistoryPoint[]; colors: Colors }) {
    const temps = history.map((h) => h.temperature).filter((t): t is number => t != null);
    const { min, max } = bornes(temps);
    const pct = value == null ? 0 : Math.max(0, Math.min(1, (value - range.min) / (range.max - range.min)));
    return (
        <View style={styles.dial}>
            <Svg width="100%" height="100%" viewBox="0 0 200 172">
                <Path d={ARC} fill="none" stroke={colors.line} strokeWidth="12" strokeLinecap="round" />
                {pct > 0 && (
                    <Path d={ARC} fill="none" stroke={colors.temp} strokeWidth="12" strokeLinecap="round" strokeDasharray={[pct * ARC_LEN, ARC_LEN]} />
                )}
            </Svg>
            <View style={styles.dialCenter} pointerEvents="none">
                <Text maxFontSizeMultiplier={1} style={[styles.dialValue, { color: colors.temp }]}>{fr(value)}°</Text>
                {temps.length > 0 && (
                    <Text maxFontSizeMultiplier={1} style={[styles.dialRange, { color: colors.muted }]}>
                        min {fr(min)}° · max {fr(max)}°
                    </Text>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    dial: { width: 230, height: 198, alignSelf: 'center', marginTop: 6 },
    dialCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    dialValue: { fontSize: 56, fontWeight: '600', letterSpacing: -2 },
    dialRange: { fontSize: 12, marginTop: 4 },
});
