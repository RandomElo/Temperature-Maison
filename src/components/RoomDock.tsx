import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fr } from '../utils/weather';
import type { Colors, Place } from '../types';

type Props = { places: Place[]; selectedId: string | undefined; onSelect: (id: string) => void; colors: Colors };

export default function RoomDock({ places, selectedId, onSelect, colors }: Props) {
    const { width: screenWidth } = useWindowDimensions();
    const dockRef = useRef<ScrollView>(null);
    const dockItems = useRef<Record<string, number>>({});

    // La pièce choisie reste visible dans la barre du bas quand celle-ci défile
    const showSelected = () => {
        const x = dockItems.current[selectedId ?? ''];
        if (x != null) dockRef.current?.scrollTo({ x: Math.max(0, x - screenWidth / 2 + 35), animated: true });
    };
    useEffect(showSelected, [selectedId]);

    return (
        <SafeAreaView edges={['bottom']} style={[styles.dockWrap, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <ScrollView ref={dockRef} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dock}>
                {places.map((p) => {
                    const on = p.id === selectedId;
                    return (
                        <TouchableOpacity
                            key={p.id}
                            onPress={() => onSelect(p.id)}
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
    );
}

const styles = StyleSheet.create({
    dockWrap: { borderTopWidth: 1 },
    dock: { flexGrow: 1, gap: 4, paddingHorizontal: 8, paddingVertical: 8 },
    dockItem: { flexGrow: 1, minWidth: 62, minHeight: 58, paddingHorizontal: 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2 },
    dockName: { fontSize: 12 },
    dockTemp: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
