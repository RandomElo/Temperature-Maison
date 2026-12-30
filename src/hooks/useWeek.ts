import { useEffect, useState } from 'react';
import { fetchWeek } from '../services/api';
import type { WeekDay } from '../types';

/** Données des 7 derniers jours, chargées seulement quand `actif`. */
export default function useWeek(actif: boolean, selectedDate: Date, lastSync: Date | null) {
    const [week, setWeek] = useState<WeekDay[] | null>(null);
    const [weekLoading, setWeekLoading] = useState(false);

    useEffect(() => {
        if (!actif) return undefined;
        let annule = false;
        setWeekLoading(true);
        fetchWeek(selectedDate).then((w) => {
            if (!annule) { setWeek(w); setWeekLoading(false); }
        });
        return () => { annule = true; };
    }, [actif, selectedDate, lastSync]);

    return { week, weekLoading };
}
