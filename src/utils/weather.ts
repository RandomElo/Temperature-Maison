import type { DaySeries, HistoryPoint, Place, WeekDay } from '../types';

export function fr(v: number | null, decimals = 1) {
    return v == null ? '–' : v.toFixed(decimals).replace('.', ',');
}

// Moyenne de température par heure (24 valeurs, null si aucune mesure)
export function hourlyMeans(history: HistoryPoint[]) {
    const sums = Array(24).fill(0), counts = Array(24).fill(0);
    history.forEach((h) => {
        if (h.temperature == null) return;
        const hr = new Date(h.timestamp).getHours();
        sums[hr] += h.temperature;
        counts[hr] += 1;
    });
    return sums.map((sm, i) => (counts[i] ? sm / counts[i] : null));
}

// Une série par jour pour la pièce choisie
export function weekSeries(week: WeekDay[] | null, room: Place | undefined): DaySeries[] {
    if (!week || !room) return [];
    return week.map(({ date, data }) => {
        let history: HistoryPoint[] = [];
        if (data) {
            const src = room.id === 'exterieur' ? data.exterior : data.rooms.find((r) => r.id === room.id);
            history = src ? src.history : [];
        }
        return { date, values: hourlyMeans(history) };
    });
}

/** Minimum et maximum sans étaler le tableau en arguments (limite de la pile). */
export const bornes = (valeurs: number[]) => valeurs.reduce(
    (b, v) => ({ min: v < b.min ? v : b.min, max: v > b.max ? v : b.max }),
    { min: Infinity, max: -Infinity },
);
