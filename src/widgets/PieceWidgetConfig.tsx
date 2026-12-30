// Écran ouvert à la pose du widget : choix de la pièce.
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { WidgetConfigurationScreenProps } from 'react-native-android-widget';
import { fetchData } from '../services/api';
import { PALETTES } from '../theme/palettes';
import { avecDehors, trouverPiece } from '../utils/pieces';
import { fr } from '../utils/weather';
import { dessiner, ecrireCache, mesuresDe } from './rendu';
import { cleRoom } from './stockage';
import type { Room } from '../types';

export function WidgetConfigScreen({ widgetInfo, setResult, renderWidget }: WidgetConfigurationScreenProps) {
    const colors = PALETTES[useColorScheme() === 'dark' ? 'dark' : 'light'];
    const [rooms, setRooms] = useState<Room[]>([]);
    const [choisie, setChoisie] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [erreur, setErreur] = useState<string | null>(null);
    const [debugLines, setDebugLines] = useState<string[]>([]);

    const log = (msg: string) => {
        setDebugLines((prev) => [...prev, `${new Date().toLocaleTimeString()} - ${msg}`]);
    };

    const charger = useCallback(async () => {
        setLoading(true);
        setErreur(null);
        log('mount, widgetId=' + widgetInfo?.widgetId);
        try {
            const data = await fetchData(new Date());
            const lieux = avecDehors(data.rooms, data.exterior);
            const actuelle = await AsyncStorage.getItem(cleRoom(widgetInfo.widgetId));
            setChoisie((actuelle && trouverPiece(lieux, actuelle)?.id) || null);
            setRooms(lieux);
            log(`fetchData OK, ${lieux.length} pièces`);
        } catch (e) {
            log('fetchData ERREUR: ' + String(e));
            setErreur('Serveur injoignable');
        } finally {
            setLoading(false);
        }
    }, [widgetInfo?.widgetId]);

    useEffect(() => {
        charger();
    }, [charger]);

    const selectRoom = async (room: Room) => {
        try {
            const mesures = mesuresDe(room);
            await AsyncStorage.setItem(cleRoom(widgetInfo.widgetId), room.id);
            await ecrireCache(widgetInfo.widgetId, mesures);
            renderWidget(dessiner(mesures, widgetInfo));
            setResult('ok');
        } catch (e) {
            log('ERREUR: ' + String(e));
            setErreur('Enregistrement impossible');
        }
    };

    return (
        <SafeAreaView style={[styles.fond, { backgroundColor: colors.bg }]}>
            <Text style={[styles.titre, { color: colors.ink }]}>Choisir une pièce pour ce widget</Text>

            {loading ? (
                <ActivityIndicator style={styles.fond} color={colors.temp} />
            ) : (
                <>
                    {erreur && (
                        <View style={styles.erreur}>
                            <Text style={{ color: colors.muted }}>{erreur}</Text>
                            <Pressable onPress={charger} style={[styles.bouton, { backgroundColor: colors.temp }]}>
                                <Text style={[styles.boutonTexte, { color: colors.surface }]}>Réessayer</Text>
                            </Pressable>
                        </View>
                    )}
                    <FlatList
                        data={rooms}
                        keyExtractor={(r) => r.id}
                        contentContainerStyle={styles.liste}
                        renderItem={({ item }) => {
                            const on = item.id === choisie;
                            return (
                                <Pressable
                                    onPress={() => selectRoom(item)}
                                    accessibilityState={{ selected: on }}
                                    style={[styles.ligne, { backgroundColor: colors.surface, borderColor: on ? colors.temp : colors.line }]}
                                >
                                    <View style={styles.nom}>
                                        <Text numberOfLines={1} style={[styles.nomTexte, { color: colors.ink }]}>{item.name}</Text>
                                        <Text style={{ color: colors.muted }}>
                                            {`${fr(item.current.temperature)}° · ${item.current.humidity == null ? '–' : Math.round(item.current.humidity)} %`}
                                        </Text>
                                    </View>
                                    {on && <Text style={[styles.coche, { color: colors.temp }]}>✓</Text>}
                                </Pressable>
                            );
                        }}
                    />
                </>
            )}

            {/* Journal, en développement seulement */}
            {__DEV__ && (
                <ScrollView style={styles.journal}>
                    <Text style={styles.journalTexte}>DEBUG ({debugLines.length})</Text>
                    {debugLines.map((line, i) => (
                        <Text key={i} style={styles.journalTexte}>{line}</Text>
                    ))}
                </ScrollView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    fond: { flex: 1 },
    titre: { fontSize: 20, fontWeight: '700', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14 },
    liste: { paddingHorizontal: 18, paddingBottom: 18, gap: 10 },
    ligne: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 2, paddingHorizontal: 16, paddingVertical: 12 },
    nom: { flex: 1, gap: 2 },
    nomTexte: { fontSize: 17, fontWeight: '600' },
    coche: { fontSize: 20, fontWeight: '700' },
    erreur: { alignItems: 'center', gap: 12, padding: 18 },
    bouton: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
    boutonTexte: { fontSize: 15, fontWeight: '600' },
    journal: { maxHeight: 120, flexGrow: 0, backgroundColor: '#111', padding: 8 },
    journalTexte: { color: '#0f0', fontSize: 10, fontFamily: 'monospace' },
});
