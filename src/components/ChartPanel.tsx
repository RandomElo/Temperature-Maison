import React, { useDeferredValue, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { CHART_SIDE_MARGIN } from '../constantes';
import DayChart from './DayChart';
import WeekChart from './WeekChart';
import { weekSeries } from '../utils/weather';
import type { Colors, Place, WeekDay } from '../types';

export type Mode = 'jour' | '7j';

type Props = {
    room: Place | undefined;
    date: Date;
    mode: Mode;
    onMode: (mode: Mode) => void;
    week: WeekDay[] | null;
    weekLoading: boolean;
    colors: Colors;
};

export default function ChartPanel({ room, date, mode, onMode, week, weekLoading, colors }: Props) {
    const { width: screenWidth } = useWindowDimensions();
    // Les graphiques suivent après le cadran et la barre, qui réagissent tout de suite
    const chartRoom = useDeferredValue(room);
    const series = useMemo(() => weekSeries(week, chartRoom), [week, chartRoom]);
    if (!chartRoom) return null;
    const chartKey = `${chartRoom.id}-${date.getTime()}`;

    return (
        <View style={[styles.chartBox, { backgroundColor: colors.surface }]}>
            <View style={[styles.modeRow, { backgroundColor: colors.surface2 }]}>
                {([['jour', 'Jour'], ['7j', '7 jours']] as const).map(([k, label]) => (
                    <TouchableOpacity
                        key={k}
                        onPress={() => onMode(k)}
                        style={[styles.modeBtn, mode === k && { backgroundColor: colors.surface }]}
                    >
                        <Text style={{ color: mode === k ? colors.ink : colors.muted, fontWeight: '600', fontSize: 13 }}>{label}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {mode === '7j' ? (
                <>
                    <Text style={{ color: colors.temp, fontSize: 11, fontWeight: '600', marginBottom: 6 }}>
                        Température par heure (°C)
                    </Text>
                    {weekLoading && !week ? (
                        <ActivityIndicator style={{ paddingVertical: 60 }} color={colors.muted} />
                    ) : (
                        <WeekChart key={chartKey} series={series} width={screenWidth - CHART_SIDE_MARGIN} colors={colors} />
                    )}
                </>
            ) : (
                <>
                    <Text style={{ color: colors.temp, fontSize: 11, fontWeight: '600', marginBottom: 4 }}>
                        Température (°C)
                    </Text>
                    <DayChart key={'t' + chartKey} history={chartRoom.history} field="temperature" unit="°C" color={colors.temp} width={screenWidth - CHART_SIDE_MARGIN} colors={colors} />
                    <Text style={{ color: colors.hum, fontSize: 11, fontWeight: '600', marginTop: 15, marginBottom: 4 }}>
                        Humidité (%)
                    </Text>
                    <DayChart key={'h' + chartKey} history={chartRoom.history} field="humidity" unit="%" color={colors.hum} width={screenWidth - CHART_SIDE_MARGIN} colors={colors} />
                </>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    chartBox: { borderRadius: 18, padding: 12, elevation: 2 },
    modeRow: { flexDirection: 'row', borderRadius: 10, padding: 3, marginBottom: 12 },
    modeBtn: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8 },
});
