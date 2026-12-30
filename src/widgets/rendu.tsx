// Lit les mesures d'un widget et le dessine, en clair et en sombre (Android suit le thème du système).
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { fetchData } from '../services/api';
import { avecDehors, trouverPiece } from '../utils/pieces';
import { PieceWidget, type PieceWidgetProps } from './PieceWidget';
import { cleCache, cleRoom } from './stockage';
import type { Room, WeatherData } from '../types';

export const NOM_WIDGET = 'PieceWidget';

type Mesures = Omit<PieceWidgetProps, 'theme' | 'width' | 'height'>;
type Taille = { width?: number; height?: number };
type Charger = () => Promise<WeatherData>;

const POINTS_COURBE = 48;
const vide = (roomName: string, message: string): Mesures => ({ roomName, message, temperature: null, humidity: null });

export function mesuresDe(room: Room): Mesures {
    const temps = room.history.map((h) => h.temperature).filter((t): t is number => t != null);
    const pas = Math.max(1, Math.ceil(temps.length / POINTS_COURBE));
    return {
        roomName: room.name,
        temperature: room.current.temperature,
        humidity: room.current.humidity,
        lastUpdate: new Date(room.current.timestamp),
        // Un point sur `pas`, en gardant toujours la dernière mesure
        courbe: temps.filter((_, i) => (temps.length - 1 - i) % pas === 0),
    };
}

export async function lireCache(widgetId: number): Promise<Mesures | null> {
    const brut = await AsyncStorage.getItem(cleCache(widgetId));
    if (!brut) return null;
    try {
        const m = JSON.parse(brut);
        return { ...m, lastUpdate: m.lastUpdate ? new Date(m.lastUpdate) : undefined };
    } catch {
        return null;
    }
}

export const ecrireCache = (widgetId: number, mesures: Mesures) =>
    AsyncStorage.setItem(cleCache(widgetId), JSON.stringify(mesures));

/** Mesures à afficher pour ce widget. Ne rejette pas : une panne devient un état affiché. */
export async function mesuresWidget(widgetId: number, charger: Charger = () => fetchData(new Date())): Promise<Mesures> {
    try {
        const roomId = await AsyncStorage.getItem(cleRoom(widgetId));
        if (!roomId) return vide('À configurer', 'Appui long sur le widget pour choisir la pièce');

        const { rooms, exterior } = await charger();
        const room = trouverPiece(avecDehors(rooms, exterior), roomId);
        // Juste après minuit, une pièce n'a pas encore de mesure : la dernière connue reste affichée
        if (!room) return (await lireCache(widgetId)) ?? vide('Pièce introuvable', 'Aucune mesure aujourd’hui');

        // Ancien identifiant converti une fois pour toutes
        if (room.id !== roomId) await AsyncStorage.setItem(cleRoom(widgetId), room.id);
        const mesures = mesuresDe(room);
        await ecrireCache(widgetId, mesures);
        return mesures;
    } catch (e) {
        console.warn('Widget : mesures indisponibles', e);
        const cache = await lireCache(widgetId).catch(() => null);
        return cache ? { ...cache, horsLigne: true } : vide('Erreur réseau', 'Serveur injoignable');
    }
}

export const dessiner = (mesures: Mesures, { width, height }: Taille) => ({
    light: <PieceWidget {...mesures} width={width || undefined} height={height || undefined} theme="light" />,
    dark: <PieceWidget {...mesures} width={width || undefined} height={height || undefined} theme="dark" />,
});

/** Redessine tous les widgets posés, avec une seule requête (ou les données déjà reçues). */
export async function actualiserWidgets(donnees?: WeatherData) {
    let requete: Promise<WeatherData> | undefined;
    const charger = () => (requete ??= donnees ? Promise.resolve(donnees) : fetchData(new Date()));
    const rendus: Promise<unknown>[] = [];
    await requestWidgetUpdate({
        widgetName: NOM_WIDGET,
        renderWidget: (info) => {
            const rendu = mesuresWidget(info.widgetId, charger).then((m) => dessiner(m, info));
            rendus.push(rendu);
            return rendu;
        },
    });
    // La bibliothèque n'attend pas les rendus : la tâche de fond se terminerait avant eux
    await Promise.all(rendus);
}
