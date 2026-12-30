import { API_URL } from '../config';
import { idDepuisNom } from '../utils/pieces';
import type { Capteur, Exterior, HistoryPoint, Mesure, Room, WeatherData, WeekDay } from '../types';

type Point = { timestamp: string; heure: string; valeur: number };

// Une journée compte quelques centaines de points : au-delà, la réponse est anormale.
const TIMEOUT_MS = 8000;
const MAX_POINTS = 5000;
const HEURE = /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** Nombre fini, ou null (null, chaîne vide, texte et booléens ne valent pas 0). */
function num(v: unknown): number | null {
    if ((typeof v !== 'number' && typeof v !== 'string') || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
}

/** Points valides seulement, datés du jour demandé. */
function convertirHistorique(histo: unknown, jour: Date): Point[] {
    if (!Array.isArray(histo)) return [];
    return (histo.slice(-MAX_POINTS) as (Mesure | null)[]).flatMap((pt) => {
        const heure = pt?.heure;
        const valeur = num(pt?.valeur);
        if (typeof heure !== 'string' || !HEURE.test(heure) || valeur == null) return [];
        return [{ timestamp: heureVersDate(heure, jour).toISOString(), heure, valeur }];
    });
}

function toISODate(d: Date) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function heureVersDate(heure: string, jour: Date) {
    const [h, m, s] = heure.split(':').map(Number);
    const d = new Date(jour);
    d.setHours(h, m, s || 0, 0);
    return d;
}

const last = <T>(a: T[]): T | undefined => a[a.length - 1];

/** Température et humidité réunies par heure de mesure (une heure peut être répétée). */
function mergeHistory(temp: Point[], hum: Point[]): HistoryPoint[] {
    const parHeure = new Map<string, number[]>();
    hum.forEach((p) => {
        const file = parHeure.get(p.heure);
        if (file) file.push(p.valeur);
        else parHeure.set(p.heure, [p.valeur]);
    });
    return temp.map((pt) => ({ timestamp: pt.timestamp, temperature: pt.valeur, humidity: parHeure.get(pt.heure)?.shift() ?? null }));
}

/** Dernière mesure, ou la moyenne du capteur sans historique. */
function derniere(histo: Point[], moyenne: unknown): number | null {
    const point = last(histo);
    if (point) return point.valeur;
    return num(moyenne);
}

function mapRoom(r: Capteur, i: number, jour: Date, pris: Set<string>): Room {
    const temp = convertirHistorique(r.historiqueTemperature, jour);
    const hum = convertirHistorique(r.historiqueHumidite, jour);
    const nom = typeof r.nom === 'string' ? r.nom.trim().slice(0, 40) : '';
    // Deux capteurs de même nom : « salon », puis « salon~2 ».
    const base = nom ? idDepuisNom(nom) : 'piece-' + i;
    let id = base;
    for (let n = 2; pris.has(id); n++) id = `${base}~${n}`;
    pris.add(id);
    return {
        id,
        name: nom || 'Pièce ' + (i + 1),
        current: {
            temperature: derniere(temp, r.moyenneTemperature),
            humidity: derniere(hum, r.moyenneHumidite),
            timestamp: last(temp)?.timestamp ?? new Date().toISOString(),
        },
        pressure: derniere(convertirHistorique(r.historiquePression, jour), r.moyennePression),
        history: mergeHistory(temp, hum),
    };
}

// Les données extérieures sont répétées sur chaque capteur : on les lit sur le premier.
function mapExterior(premier: Capteur, jour: Date): Exterior | null {
    const temp = convertirHistorique(premier.historiqueTemperatureExterieur, jour);
    const hum = convertirHistorique(premier.historiqueHumiditesExterieur, jour);
    const history = mergeHistory(temp, hum);
    if (history.length === 0) return null;
    return {
        current: {
            temperature: last(temp)?.valeur ?? null,
            humidity: last(hum)?.valeur ?? null,
            timestamp: last(temp)?.timestamp ?? new Date().toISOString(),
        },
        history,
    };
}

function mapApiResponse(json: unknown, jour: Date): WeatherData {
    const source = (json as { donneesRetour?: Capteur[] } | null)?.donneesRetour;
    if (!Array.isArray(source)) throw new Error('Format inattendu (donneesRetour manquant)');

    const capteurs = source.filter((c): c is Capteur => c != null && typeof c === 'object');
    const pris = new Set(['exterieur']);
    const rooms = capteurs
        .map((c, i) => mapRoom(c, i, jour, pris))
        .filter((r) => r.history.length > 0 && r.current.temperature != null);
    return { rooms, exterior: capteurs[0] ? mapExterior(capteurs[0], jour) : null };
}

export async function fetchData(date: Date): Promise<WeatherData> {
    const jour = new Date(date);
    const dateParam = toISODate(jour);
    // Sans réponse au bout de 8 s, la requête (lecture comprise) est abandonnée
    const abandon = new AbortController();
    const delai = setTimeout(() => abandon.abort(), TIMEOUT_MS);
    try {
        const response = await fetch(`${API_URL}?date=${dateParam}`, { signal: abandon.signal });
        if (!response.ok) {
            throw new Error(`Erreur API: ${response.status}`);
        }
        const json = await response.json();
        return mapApiResponse(json, jour);
    } finally {
        clearTimeout(delai);
    }
}
// Les jours passés ne changent plus : on les garde en mémoire.
const cacheJours = new Map<string, WeatherData>();

/** Oublie les jours passés : ils seront redemandés. */
export const viderCache = () => cacheJours.clear();

// Données des 7 derniers jours se terminant à `endDate` (du plus ancien au plus récent).
// Un jour en échec vaut null.
export async function fetchWeek(endDate: Date): Promise<WeekDay[]> {
    const aujourdhui = toISODate(new Date());
    const jours: Date[] = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(endDate);
        d.setDate(d.getDate() - i);
        jours.push(d);
    }
    return Promise.all(
        jours.map(async (date) => {
            const cle = toISODate(date);
            if (cle !== aujourdhui && cacheJours.has(cle)) return { date, data: cacheJours.get(cle) as WeatherData };
            try {
                const data = await fetchData(date);
                if (cle !== aujourdhui) cacheJours.set(cle, data);
                return { date, data };
            } catch (e) {
                console.warn(`Mesures du ${cle} indisponibles`, e);
                return { date, data: null };
            }
        })
    );
}
