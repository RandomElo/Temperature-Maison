import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { REFRESH_MS } from '../constantes';
import { fetchData, viderCache } from '../services/api';
import { isSameDay } from '../utils/dates';
import { actualiserWidgets } from '../widgets/rendu';
import type { Exterior, Room } from '../types';

const INJOIGNABLE = /ConnectException|fetch failed|Network request failed|timeout|abort/i;

export default function useWeatherData(selectedDate: Date) {
    const [rooms, setRooms] = useState<Room[]>([]);
    const [exterior, setExterior] = useState<Exterior | null>(null);
    const [lastSync, setLastSync] = useState<Date | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [retours, setRetours] = useState(0); // retours au premier plan
    // Numéro de la dernière requête : la réponse d'une plus ancienne est ignorée
    const requete = useRef(0);

    const refresh = useCallback(async () => {
        const numero = ++requete.current;
        setLoading(true);
        try {
            const data = await fetchData(selectedDate);
            if (numero !== requete.current) return;
            setRooms(data.rooms);
            setExterior(data.exterior);
            setLastSync(new Date());
            setErrorMsg(null);
            // Les widgets reprennent les mesures du jour que l'application vient de recevoir
            if (isSameDay(selectedDate, new Date())) actualiserWidgets(data).catch((e) => console.warn('Widgets non actualisés', e));
        } catch (e) {
            console.error(e);
            if (numero !== requete.current) return;
            const message = String((e as Error)?.message ?? e);
            if (INJOIGNABLE.test(message)) {
                setErrorMsg('Impossible de se connecter au serveur');
            } else {
                setErrorMsg('Échec de la récupération : ' + message);
            }
        } finally {
            if (numero === requete.current) setLoading(false);
        }
    }, [selectedDate]);

    // Actualisation suspendue quand l'application n'est pas à l'écran, reprise au retour
    useEffect(() => {
        let intervalle: ReturnType<typeof setInterval> | undefined;
        const arreter = () => clearInterval(intervalle);
        const demarrer = () => {
            arreter();
            refresh();
            intervalle = setInterval(refresh, REFRESH_MS);
        };
        if (AppState.currentState !== 'background') demarrer();
        const abonnement = AppState.addEventListener('change', (etat) => {
            if (etat !== 'active') return arreter();
            // Une réponse fausse ou incomplète gardée en mémoire ne survit pas au retour
            viderCache();
            setRetours((n) => n + 1);
            return demarrer();
        });
        return () => {
            arreter();
            abonnement.remove();
        };
    }, [refresh]);

    return { rooms, exterior, lastSync, errorMsg, loading, refresh, retours };
}
