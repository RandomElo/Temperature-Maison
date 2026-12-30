import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { DimensionValue, ViewStyle } from 'react-native';
import type { Colors } from '../types';

// Silhouette de l'écran d'accueil, affichée tant que les premières mesures ne sont pas arrivées.
// Les dimensions reprennent celles de l'écran réel pour que rien ne saute à l'arrivée des données.
export default function Skeleton({ colors }: { colors: Colors }) {
    const opacity = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        const step = (toValue: number) => Animated.timing(opacity, { toValue, duration: 700, useNativeDriver: true });
        const loop = Animated.loop(Animated.sequence([step(0.55), step(1)]));
        loop.start();
        return () => loop.stop();
    }, [opacity]);

    const bar = (width: DimensionValue, height: number, style?: ViewStyle) => (
        <View style={[{ width, height, borderRadius: height / 2, backgroundColor: colors.line }, style]} />
    );
    const card = [styles.card, { backgroundColor: colors.surface }];

    return (
        <View style={styles.fill} accessibilityLabel="Chargement">
            <Animated.View style={[styles.content, { opacity }]}>
                <View style={styles.header}>
                    <View>
                        {bar(130, 20, { marginTop: 4 })}
                        {bar(110, 10, { marginTop: 10 })}
                    </View>
                    {bar(38, 38)}
                </View>

                <View style={styles.dial}>
                    <Svg width="100%" height="100%" viewBox="0 0 200 172">
                        <Path d="M 45.6 154.4 A 77 77 0 1 1 154.4 154.4" fill="none" stroke={colors.line} strokeWidth="12" strokeLinecap="round" />
                    </Svg>
                    <View style={styles.center}>
                        {bar(110, 40)}
                        {bar(120, 10, { marginTop: 14 })}
                    </View>
                </View>

                <View style={styles.vals}>
                    {[0, 1].map((i) => (
                        <View key={i} style={[card, styles.val]}>
                            {bar(60, 10)}
                            {bar(80, 20, { marginTop: 10 })}
                        </View>
                    ))}
                </View>

                <View style={[card, styles.date]}>
                    {bar(34, 34)}
                    {bar(100, 12)}
                    {bar(34, 34)}
                </View>

                <View style={[card, styles.chart]}>
                    {bar('100%', 36)}
                    {bar(110, 10, { marginTop: 18 })}
                    {[0, 1, 2, 3].map((i) => <React.Fragment key={i}>{bar('100%', 2, { marginTop: 40 })}</React.Fragment>)}
                </View>
            </Animated.View>

            <SafeAreaView edges={['bottom']} style={[styles.dockWrap, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <Animated.View style={[styles.dock, { opacity }]}>
                    {[0, 1, 2, 3, 4].map((i) => (
                        <View key={i} style={styles.dockItem}>
                            {bar(44, 10)}
                            {bar(50, 18, { marginTop: 8 })}
                        </View>
                    ))}
                </Animated.View>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    fill: { flex: 1 },
    content: { flex: 1, overflow: 'hidden', paddingHorizontal: 18, paddingTop: 12 },
    header: { flexDirection: 'row', justifyContent: 'space-between' },
    dial: { width: 230, height: 198, alignSelf: 'center', marginTop: 6 },
    center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    card: { borderRadius: 18 },
    vals: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    val: { flex: 1, height: 66, paddingHorizontal: 12, justifyContent: 'center' },
    date: { height: 50, marginBottom: 12, paddingHorizontal: 8, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    chart: { height: 300, padding: 12 },
    dockWrap: { borderTopWidth: 1 },
    dock: { flexDirection: 'row', padding: 8 },
    dockItem: { flex: 1, height: 58, alignItems: 'center', justifyContent: 'center' },
});
