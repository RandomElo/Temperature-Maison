import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchData, getURL } from '../services/api';
import type { Exterior, Room } from '../types';

const REFRESH_MS = 5 * 60000; // auto-actualisation toutes les 5 min

export default function useWeatherData(selectedDate: Date) {
    const [rooms, setRooms] = useState<Room[]>([]);
    const [exterior, setExterior] = useState<Exterior | null>(null);
    const [lastSync, setLastSync] = useState<Date | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const refresh = useCallback(async () => {
        setLoading(true);
        try {
            const data = await fetchData(selectedDate);
            setRooms(data.rooms);
            setExterior(data.exterior);
            setLastSync(new Date());
            setErrorMsg(null);
        } catch (err) {
            const e = err as Error;
            console.error(e);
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
        return () => clearInterval(intervalRef.current ?? undefined);
    }, [refresh]);

    return { rooms, exterior, lastSync, errorMsg, loading, refresh };
}
