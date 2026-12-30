import { useEffect, useState } from 'react';
import { fetchWeek } from '../services/api';
import { isSameDay } from '../utils/dates';
import type { WeekDay } from '../types';

/** Données des 7 derniers jours, chargées seulement quand `actif`. */
export default function useWeek(actif: boolean, selectedDate: Date, lastSync: Date | null) {
    const [week, setWeek] = useState<WeekDay[] | null>(null);
    const [weekLoading, setWeekLoading] = useState(false);

    // Un jour passé ne bouge plus : seule la semaine qui finit aujourd'hui suit l'actualisation
    const cycle = isSameDay(selectedDate, new Date()) ? lastSync : null;

    useEffect(() => {
        if (!actif) return undefined;
        let annule = false;
        setWeekLoading(true);
        fetchWeek(selectedDate)
            .then((w) => { if (!annule) setWeek(w); })
            .catch((e) => console.error(e))
            .finally(() => { if (!annule) setWeekLoading(false); });
        return () => { annule = true; };
    }, [actif, selectedDate, cycle]);

    return { week, weekLoading };
}
