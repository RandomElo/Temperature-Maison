import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, useColorScheme, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DIAL_RANGES, STALE_AFTER_MS } from '../constantes';
import ChartPanel, { type Mode } from '../components/ChartPanel';
import DateNav from '../components/DateNav';
import Dial from '../components/Dial';
import RoomDock from '../components/RoomDock';
import Skeleton from '../components/Skeleton';
import useWeatherData from '../hooks/useWeatherData';
import useWeek from '../hooks/useWeek';
import { PALETTES } from '../theme/palettes';
import { isSameDay, startOfDay } from '../utils/dates';
import { fr } from '../utils/weather';
import type { Place } from '../types';

function fmtTime(d: Date) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export default function HomeScreen() {
    const scheme = useColorScheme();
    const colors = scheme === 'dark' ? PALETTES.dark : PALETTES.light;

    const [selectedDate, setSelectedDate] = useState(startOfDay(new Date()));
    const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
    const [mode, setMode] = useState<Mode>('jour');
    const { rooms, exterior, lastSync, errorMsg, loading, refresh } = useWeatherData(selectedDate);
    const { week, weekLoading } = useWeek(mode === '7j', selectedDate, lastSync);

    // La première pièce reçue est choisie d'office
    useEffect(() => {
        setSelectedRoomId((prev) => prev || (rooms[0]?.id ?? null));
    }, [rooms]);

    const isToday = isSameDay(selectedDate, startOfDay(new Date()));
    const places = useMemo<Place[]>(
        () => (exterior
            ? [...rooms, { id: 'exterieur', name: 'Dehors', current: exterior.current, history: exterior.history, pressure: null }]
            : rooms),
        [rooms, exterior],
    );
    const selectedRoom = places.find((r) => r.id === selectedRoomId) || places[0];
    const selectedId = selectedRoom && selectedRoom.id;
    const stale = isToday && selectedRoom && Date.now() - new Date(selectedRoom.current.timestamp).getTime() > STALE_AFTER_MS;

    const card = { backgroundColor: colors.surface };

    return (
        <GestureHandlerRootView style={styles.safe}>
            <StatusBar style="auto" />

            <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safe, { backgroundColor: colors.bg }]}>
                {!lastSync && !errorMsg ? (
                    <Skeleton colors={colors} />
                ) : (
                    <>
                        <ScrollView style={styles.safe} contentContainerStyle={styles.content}>
                            {/* En-tête */}
                            <View style={styles.header}>
                                <View style={styles.headerText}>
                                    <View style={styles.titleRow}>
                                        <Text style={[styles.h1, { color: colors.ink }]}>{selectedRoom ? selectedRoom.name : 'Station météo'}</Text>
                                        {stale && <View accessibilityLabel="Données anciennes" style={[styles.dot, { backgroundColor: colors.warn }]} />}
                                    </View>
                                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                                        {errorMsg
                                            ? errorMsg
                                            : lastSync
                                                ? 'Mis à jour à ' + fmtTime(lastSync)
                                                : 'En attente de données…'}
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    onPress={refresh}
                                    accessibilityLabel="Actualiser"
                                    style={[styles.iconBtn, card, { borderColor: colors.line }]}
                                >
                                    {loading ? (
                                        <ActivityIndicator size="small" color={colors.muted} />
                                    ) : (
                                        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth="2" strokeLinecap="round">
                                            <Path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" />
                                            <Path d="M21 3v5h-5" />
                                        </Svg>
                                    )}
                                </TouchableOpacity>
                            </View>

                            {selectedRoom ? (
                                <>
                                    <Dial
                                        value={selectedRoom.current.temperature}
                                        range={DIAL_RANGES[selectedId === 'exterieur' ? 'exterieur' : 'piece']}
                                        history={selectedRoom.history}
                                        colors={colors}
                                    />

                                    <View style={styles.vals}>
                                        <View style={[styles.val, card]}>
                                            <Text style={[styles.valLabel, { color: colors.muted }]}>Humidité</Text>
                                            <Text numberOfLines={1} style={[styles.valValue, { color: colors.hum }]}>
                                                {selectedRoom.current.humidity == null ? '–' : Math.round(selectedRoom.current.humidity)} %
                                            </Text>
                                        </View>
                                        {selectedRoom.pressure != null && (
                                            <View style={[styles.val, card]}>
                                                <Text style={[styles.valLabel, { color: colors.muted }]}>Pression</Text>
                                                <Text numberOfLines={1} style={[styles.valValue, { color: colors.ink }]}>
                                                    {fr(selectedRoom.pressure)} hPa
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                </>
                            ) : (
                                <Text style={{ textAlign: 'center', color: colors.muted, marginVertical: 40 }}>
                                    {errorMsg ? errorMsg : 'Aucune donnée.'}
                                </Text>
                            )}

                            <DateNav date={selectedDate} onChange={setSelectedDate} colors={colors} />

                            <ChartPanel
                                room={selectedRoom}
                                date={selectedDate}
                                mode={mode}
                                onMode={setMode}
                                week={week}
                                weekLoading={weekLoading}
                                colors={colors}
                            />
                        </ScrollView>

                        {places.length > 0 && (
                            <RoomDock places={places} selectedId={selectedId} onSelect={setSelectedRoomId} colors={colors} />
                        )}
                    </>
                )}
            </SafeAreaView>
        </GestureHandlerRootView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1 },
    content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 20 },
    header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
    headerText: { flex: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    h1: { fontSize: 22, fontWeight: '700', marginBottom: 2 },
    iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    dot: { width: 8, height: 8, borderRadius: 4 },
    vals: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    val: { flex: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 10, elevation: 1 },
    valLabel: { fontSize: 12 },
    valValue: { fontSize: 22, fontWeight: '600' },
});
