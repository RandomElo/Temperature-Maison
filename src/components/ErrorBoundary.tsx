import React, { Component, type ReactNode } from 'react';
import { Appearance, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PALETTES } from '../theme/palettes';

/** Une erreur d'affichage montre un écran de reprise au lieu de fermer l'application. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { erreur: boolean }> {
    state = { erreur: false };

    static getDerivedStateFromError() {
        return { erreur: true };
    }

    componentDidCatch(e: unknown) {
        console.error(e);
    }

    render() {
        if (!this.state.erreur) return this.props.children;
        const colors = PALETTES[Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'];
        return (
            <View style={[styles.fond, { backgroundColor: colors.bg }]}>
                <Text style={[styles.titre, { color: colors.ink }]}>Affichage impossible</Text>
                <TouchableOpacity style={[styles.bouton, { backgroundColor: colors.temp }]} onPress={() => this.setState({ erreur: false })}>
                    <Text style={[styles.texte, { color: colors.surface }]}>Réessayer</Text>
                </TouchableOpacity>
            </View>
        );
    }
}

const styles = StyleSheet.create({
    fond: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
    titre: { fontSize: 18, fontWeight: '700' },
    bouton: { borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
    texte: { fontSize: 15, fontWeight: '600' },
});
