import React, { useState, useEffect, useCallback, useRef, useMemo, useDeferredValue } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    useWindowDimensions,
    useColorScheme,
    Platform,
    ActivityIndicator,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Network from 'expo-network';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './widgets/tachePieceWidget.js';

import { fetchData, fetchWeek, getURL } from './api.js';
import WeekChart from './WeekChart.js';
import DayChart from './DayChart.js';
import Skeleton from './Skeleton.js';
/*
  ---------------------------------------------------------------------------
  Station météo — version React Native / Expo (fichier unique)
  ---------------------------------------------------------------------------
  Dépendances à installer dans le projet Expo :

    npx expo install react-native-svg
    npx expo install @react-native-community/datetimepicker

  Ce fichier peut être utilisé tel quel comme App.js d'un projet Expo vierge
  (npx create-expo-app puis remplacer App.js par ce fichier).
  ---------------------------------------------------------------------------
*/

// ---------------------------------------------------------------
// CONFIGURATION
// ---------------------------------------------------------------

const OPENWEATHER_URL = process.env.EXPO_PUBLIC_OPENWEATHER_URL;
const REFRESH_MS = 5 * 60000; // auto-actualisation toutes les 5 min
// ---------------------------------------------------------------
// PALETTES DE COULEURS (clair / sombre)
// ---------------------------------------------------------------
const PALETTES = {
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

// ---------------------------------------------------------------
// UTILITAIRES DATE
// ---------------------------------------------------------------
function startOfDay(d) {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
}
function isSameDay(a, b) {
    return a.toDateString() === b.toDateString();
}

function formatDateLabel(d) {
    const today = startOfDay(new Date());
    if (isSameDay(d, today)) return "Aujourd'hui";
    const hier = new Date(today);
    hier.setDate(hier.getDate() - 1);
    if (isSameDay(d, hier)) return 'Hier';
    return d.toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}
function fmtTime(d) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

// ---------------------------------------------------------------
// ADAPTATION DE LA RÉPONSE DE L'API /api/ecran-accueil
// L'API renvoie { donneesRetour: [{ nom, moyenneTemperature,
// historiqueTemperature:[{heure,valeur}], moyenneHumidite,
// historiqueHumidite, moyennePression, historiquePression }] }
// L'historique ne couvre que la journée en cours (reset à minuit).
// ---------------------------------------------------------------

// ---------------------------------------------------------------
// COMPOSANT : Cadran de la température
// ---------------------------------------------------------------
const ARC = 'M 45.6 154.4 A 77 77 0 1 1 154.4 154.4';
const ARC_LEN = 77 * 1.5 * Math.PI;

function fr(v, decimals = 1) {
    return v == null ? '–' : v.toFixed(decimals).replace('.', ',');
}

function Dial({ value, range, history, colors }) {
    const temps = history.map((h) => h.temperature).filter((t) => t != null);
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
                        min {fr(Math.min(...temps))}° · max {fr(Math.max(...temps))}°
                    </Text>
                )}
            </View>
        </View>
    );
}

// ---------------------------------------------------------------
// APPLICATION PRINCIPALE
// ---------------------------------------------------------------
registerWidgetTaskHandler(widgetTaskHandler);
export default function App() {
    const scheme = useColorScheme();
    const colors = scheme === 'dark' ? PALETTES.dark : PALETTES.light;

    const [selectedDate, setSelectedDate] = useState(startOfDay(new Date()));
    const [showPicker, setShowPicker] = useState(false);
    const [rooms, setRooms] = useState([]);
    const [selectedRoomId, setSelectedRoomId] = useState(null);
    const [lastSync, setLastSync] = useState(null);
    const [errorMsg, setErrorMsg] = useState(null);
    const [loading, setLoading] = useState(false);
    const intervalRef = useRef(null);
    const dockRef = useRef(null);
    const dockItems = useRef({});
    const [exterior, setExterior] = useState(null);
    const [mode, setMode] = useState('jour'); // 'jour' | '7j'
    const { width: screenWidth } = useWindowDimensions();
    const [week, setWeek] = useState(null);
    const [weekLoading, setWeekLoading] = useState(false);

    const refresh = useCallback(async () => {
        setLoading(true);
        try {
            const data = await fetchData(selectedDate);
            setRooms(data.rooms);
            setExterior(data.exterior);
            setLastSync(new Date());
            setErrorMsg(null);
            setSelectedRoomId((prev) => prev || (data.rooms[0] && data.rooms[0].id));
        } catch (e) {
            console.error(e)
            if (e.message.includes('ConnectException') || e.message.includes('fetch failed')) {
                setErrorMsg('Impossible de se connecter au serveur ' + await getURL());
            } else {
                setErrorMsg('Échec de la récupération : ' + e.message);
            }
        } finally {
            setLoading(false);
        }
    }, [selectedDate]);

    useEffect(() => {
        refresh();
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = setInterval(refresh, REFRESH_MS);
        return () => clearInterval(intervalRef.current);
    }, [refresh]);

    // Données des 7 derniers jours, chargées seulement dans ce mode
    useEffect(() => {
        if (mode !== '7j') return;
        let annule = false;
        setWeekLoading(true);
        fetchWeek(selectedDate).then((w) => {
            if (!annule) { setWeek(w); setWeekLoading(false); }
        });
        return () => { annule = true; };
    }, [mode, selectedDate, lastSync]);

    const goPrevDay = () => {
        const d = new Date(selectedDate);
        d.setDate(d.getDate() - 1);
        setSelectedDate(startOfDay(d));
    };
    const goNextDay = () => {
        const today = startOfDay(new Date());
        const d = new Date(selectedDate);
        d.setDate(d.getDate() + 1);
        if (d > today) return;
        setSelectedDate(startOfDay(d));
    };
    const onPickDate = (event, date) => {
        setShowPicker(Platform.OS === 'ios'); // iOS garde le picker inline visible via modal géré par le composant
        if (date) {
            const today = startOfDay(new Date());
            const d = startOfDay(date);
            setSelectedDate(d > today ? today : d);
        }
    };

    const isToday = isSameDay(selectedDate, startOfDay(new Date()));
    const places = useMemo(
        () => (exterior
            ? [...rooms, { id: 'exterieur', name: 'Dehors', current: exterior.current, history: exterior.history, pressure: null }]
            : rooms),
        [rooms, exterior],
    );
    const selectedRoom = places.find((r) => r.id === selectedRoomId) || places[0];
    const selectedId = selectedRoom && selectedRoom.id;
    const stale = isToday && selectedRoom && Date.now() - new Date(selectedRoom.current.timestamp).getTime() > 30 * 60000;

    // Les graphiques suivent après le cadran et la barre, qui réagissent tout de suite
    const chartRoom = useDeferredValue(selectedRoom);
    const series = useMemo(() => weekSeries(week, chartRoom), [week, chartRoom]);
    const chartKey = `${chartRoom && chartRoom.id}-${selectedDate.getTime()}`;

    // La pièce choisie reste visible dans la barre du bas quand celle-ci défile
    const showSelected = () => {
        const x = dockItems.current[selectedId];
        if (x != null) dockRef.current?.scrollTo({ x: Math.max(0, x - screenWidth / 2 + 35), animated: true });
    };
    useEffect(showSelected, [selectedId]);

    const select = (id) => {
        setSelectedRoomId(id);
    };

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
                                range={{ min: selectedId === 'exterieur' ? -15 : 14, max: selectedId === 'exterieur' ? 40 : 28 }}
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

                    {/* Navigation par jour */}
                    <View style={[styles.dateNav, card]}>
                        <TouchableOpacity
                            onPress={goPrevDay}
                            accessibilityLabel="Jour précédent"
                            style={[styles.navArrow, { backgroundColor: colors.surface2, borderColor: colors.line }]}
                        >
                            <Text style={{ color: colors.ink, fontSize: 18 }}>‹</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => setShowPicker(true)}>
                            <Text style={[styles.dateLabel, { color: colors.ink }]}>{formatDateLabel(selectedDate)}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={goNextDay}
                            disabled={isToday}
                            accessibilityLabel="Jour suivant"
                            style={[
                                styles.navArrow,
                                { backgroundColor: colors.surface2, borderColor: colors.line, opacity: isToday ? 0.3 : 1 },
                            ]}
                        >
                            <Text style={{ color: colors.ink, fontSize: 18 }}>›</Text>
                        </TouchableOpacity>
                    </View>

                    {showPicker && (
                        <DateTimePicker
                            value={selectedDate}
                            mode="date"
                            display={Platform.OS === 'ios' ? 'inline' : 'default'}
                            maximumDate={new Date()}
                            onChange={onPickDate}
                        />
                    )}

                    {/* Graphiques de la pièce choisie */}
                    {chartRoom && (
                            <View style={[styles.chartBox, { backgroundColor: colors.surface }]}>
                                <View style={[styles.modeRow, { backgroundColor: colors.surface2 }]}>
                                    {[['jour', 'Jour'], ['7j', '7 jours']].map(([k, label]) => (
                                        <TouchableOpacity
                                            key={k}
                                            onPress={() => { setMode(k); }}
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
                                            <WeekChart
                                                key={chartKey}
                                                series={series}
                                                width={screenWidth - 60}
                                                colors={colors}
                                            />
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <Text style={{ color: colors.temp, fontSize: 11, fontWeight: '600', marginBottom: 4 }}>
                                            Température (°C)
                                        </Text>
                                        <DayChart key={'t' + chartKey} history={chartRoom.history} field="temperature" unit="°C" color={colors.temp} width={screenWidth - 60} colors={colors} />
                                        <Text style={{ color: colors.hum, fontSize: 11, fontWeight: '600', marginTop: 15, marginBottom: 4 }}>
                                            Humidité (%)
                                        </Text>
                                        <DayChart key={'h' + chartKey} history={chartRoom.history} field="humidity" unit="%" color={colors.hum} width={screenWidth - 60} colors={colors} />
                                    </>
                                )}
                            </View>
                    )}
                </ScrollView>

                {places.length > 0 && (
                    <SafeAreaView edges={['bottom']} style={[styles.dockWrap, card, { borderColor: colors.line }]}>
                        <ScrollView ref={dockRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dock}>
                            {places.map((p) => {
                                const on = p.id === selectedId;
                                return (
                                    <TouchableOpacity
                                        key={p.id}
                                        onPress={() => select(p.id)}
                                        onLayout={(e) => {
                                            dockItems.current[p.id] = e.nativeEvent.layout.x;
                                            if (on) showSelected();
                                        }}
                                        accessibilityState={{ selected: on }}
                                        style={[styles.dockItem, on && { backgroundColor: colors.temp }]}
                                    >
                                        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.dockName, { color: on ? colors.surface : colors.muted }]}>
                                            {p.name}
                                        </Text>
                                        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.dockTemp, { color: on ? colors.surface : colors.ink }]}>
                                            {fr(p.current.temperature)}°
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </SafeAreaView>
                )}
                    </>
                )}
            </SafeAreaView>
        </GestureHandlerRootView>
    );
}

// Moyenne de température par heure (24 valeurs, null si aucune mesure)
function hourlyMeans(history) {
    const sums = Array(24).fill(0), counts = Array(24).fill(0);
    history.forEach((h) => {
        if (h.temperature == null) return;
        const hr = new Date(h.timestamp).getHours();
        sums[hr] += h.temperature;
        counts[hr] += 1;
    });
    return sums.map((sm, i) => (counts[i] ? sm / counts[i] : null));
}

// Une série par jour pour la pièce choisie
function weekSeries(week, room) {
    if (!week || !room) return [];
    return week.map(({ date, data }) => {
        let history = [];
        if (data) {
            const src = room.id === 'exterieur' ? data.exterior : data.rooms.find((r) => r.name === room.name);
            history = src ? src.history : [];
        }
        return { date, values: hourlyMeans(history) };
    });
}

// ---------------------------------------------------------------
// STYLES
// ---------------------------------------------------------------
const styles = StyleSheet.create({
    safe: { flex: 1 },
    content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 20 },
    header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
    headerText: { flex: 1 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    h1: { fontSize: 22, fontWeight: '700', marginBottom: 2 },
    iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    dot: { width: 8, height: 8, borderRadius: 4 },
    dial: { width: 230, height: 198, alignSelf: 'center', marginTop: 6 },
    dialCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    dialValue: { fontSize: 56, fontWeight: '600', letterSpacing: -2 },
    dialRange: { fontSize: 12, marginTop: 4 },
    vals: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    val: { flex: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 10, elevation: 1 },
    valLabel: { fontSize: 12 },
    valValue: { fontSize: 22, fontWeight: '600' },
    dateNav: { marginBottom: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 8, elevation: 1 },
    navArrow: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    dateLabel: { fontWeight: '600', fontSize: 14 },
    chartBox: {
        borderRadius: 18,
        padding: 12,
        elevation: 2
    },
    modeRow: {
        flexDirection: 'row',
        borderRadius: 10,
        padding: 3,
        marginBottom: 12
    },
    modeBtn: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 7,
        borderRadius: 8
    },
    dockWrap: { borderTopWidth: 1 },
    dock: { flexGrow: 1, gap: 4, paddingHorizontal: 8, paddingVertical: 8 },
    dockItem: { flexGrow: 1, minWidth: 62, minHeight: 58, paddingHorizontal: 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2 },
    dockName: { fontSize: 12 },
    dockTemp: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
