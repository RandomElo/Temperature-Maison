export type HistoryPoint = { timestamp: string; temperature: number | null; humidity: number | null };

export type Current = { temperature: number | null; humidity: number | null; timestamp: string };

export type Exterior = { current: Current; history: HistoryPoint[] };

export type Room = Exterior & { id: string; name: string; pressure: number | null };

/** Une entrée de la barre du bas : une pièce ou « Dehors » (sans pression). */
export type Place = Room;

export type WeatherData = { rooms: Room[]; exterior: Exterior | null };

export type WeekDay = { date: Date; data: WeatherData | null };

export type DaySeries = { date: Date; values: (number | null)[] };

export type Colors = Record<'bg' | 'surface' | 'surface2' | 'ink' | 'muted' | 'line' | 'temp' | 'hum' | 'good' | 'warn', string>;

/** Réponse de l'API : un élément par capteur. */
export type Mesure = { heure?: unknown; valeur?: unknown };

export type Capteur = {
    nom?: string;
    moyenneTemperature?: unknown;
    moyenneHumidite?: unknown;
    moyennePression?: unknown;
    historiqueTemperature?: unknown;
    historiqueHumidite?: unknown;
    historiquePression?: unknown;
    historiqueTemperatureExterieur?: unknown;
    historiqueHumiditesExterieur?: unknown;
};
