// screens/WidgetConfigScreen.tsx
import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View, ActivityIndicator, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PieceWidget } from './PieceWidget';
import { cleRoom } from './stockage';
import { fetchData } from '../services/api';
import type { WidgetConfigurationScreenProps } from 'react-native-android-widget';
import type { Room } from '../types';

export function WidgetConfigScreen({ widgetInfo, setResult, renderWidget }: WidgetConfigurationScreenProps) {
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [debugLines, setDebugLines] = useState<string[]>([]);

    const log = (msg: string) => {
        setDebugLines((prev) => [...prev, `${new Date().toLocaleTimeString()} - ${msg}`]);
    };

    useEffect(() => {
        log('mount, widgetId=' + widgetInfo?.widgetId);
        fetchData(new Date())
            .then((res) => {
                log(`fetchData OK, ${res.rooms?.length ?? 0} pièces`);
                setRooms(res.rooms);
            })
            .catch((e) => log('fetchData ERREUR: ' + String(e)))
            .finally(() => setLoading(false));
    }, []);

    const selectRoom = async (room: Room) => {
        log('PRESS sur ' + room.name);
        try {
            await AsyncStorage.setItem(cleRoom(widgetInfo.widgetId), room.id);
            log('AsyncStorage OK');

            renderWidget(
                <PieceWidget
                    roomName={room.name}
                    temperature={room.current.temperature}
                    humidity={room.current.humidity}
                />
            );
            log('renderWidget OK');

            setResult('ok');
            log('setResult OK');
        } catch (e) {
            log('ERREUR: ' + String(e));
        }
    };

    if (loading) return <ActivityIndicator style={{ flex: 1 }} />;

    return (
        <View style={{ flex: 1, padding: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', marginBottom: 12 }}>
                Choisir une pièce pour ce widget
            </Text>
            <FlatList
                data={rooms}
                keyExtractor={(r) => r.id}
                renderItem={({ item }) => (
                    <Pressable
                        onPress={() => selectRoom(item)}
                        style={{ padding: 14, borderBottomWidth: 1, borderColor: '#eee' }}
                    >
                        <Text style={{ fontSize: 16 }}>{item.name}</Text>
                        <Text style={{ color: '#888' }}>
                            {item.current.temperature?.toFixed(1)}°C · {Math.round(item.current.humidity ?? 0)}%
                        </Text>
                    </Pressable>
                )}
            />

            {/* Zone de debug temporaire */}
            <View style={{ maxHeight: 160, borderTopWidth: 2, borderColor: '#333', backgroundColor: '#111', padding: 8 }}>
                <Text style={{ color: '#0f0', fontSize: 11, fontWeight: '700', marginBottom: 4 }}>
                    DEBUG ({debugLines.length})
                </Text>
                <ScrollView>
                    {debugLines.map((line, i) => (
                        <Text key={i} style={{ color: '#0f0', fontSize: 10, fontFamily: 'monospace' }}>
                            {line}
                        </Text>
                    ))}
                </ScrollView>
            </View>
        </View>
    );
}