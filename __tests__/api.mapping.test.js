import { fetchData } from '../src/services/api';
import { capteur, chambre, reponse, reponseHttp, serie, fauxServeur } from '../test/fixtures';

const charger = async (json, date = new Date()) => {
    fauxServeur(() => json);
    return fetchData(date);
};
const uneP = async (over) => (await charger(reponse([capteur(over)]))).rooms[0];

beforeEach(() => jest.useFakeTimers().setSystemTime(new Date(2026, 5, 10, 15, 0)));
afterEach(() => jest.useRealTimers());

describe('pièces', () => {
    it('convertit un capteur complet', async () => {
        const room = await uneP();
        expect(room.name).toBe('Salon');
        expect(room.current).toEqual({
            temperature: 22.9,
            humidity: 43,
            timestamp: new Date(2026, 5, 10, 14, 30).toISOString(),
        });
        expect(room.pressure).toBe(1016.4);
        expect(room.history).toHaveLength(3);
        expect(room.history[1]).toEqual({
            timestamp: new Date(2026, 5, 10, 8, 15).toISOString(),
            temperature: 20.1,
            humidity: 50,
        });
    });

    it('garde l’ordre de l’API et des ids uniques', async () => {
        const { rooms } = await charger(reponse([capteur(), chambre(), capteur()]));
        expect(rooms.map((r) => r.name)).toEqual(['Salon', 'Chambre Est', 'Salon']);
        expect(new Set(rooms.map((r) => r.id)).size).toBe(3);
    });

    it('produit les mêmes ids pour deux réponses identiques', async () => {
        const a = await charger(reponse());
        const b = await charger(reponse());
        expect(b.rooms.map((r) => r.id)).toEqual(a.rooms.map((r) => r.id));
    });

    it('tire l’id du nom, avec un suffixe seulement pour un doublon', async () => {
        const { rooms } = await charger(reponse([capteur(), chambre(), capteur({ nom: '' }), capteur()]));
        expect(rooms.map((r) => r.id)).toEqual(['salon', 'chambre-est', 'piece-2', 'salon~2']);
    });

    it('garde l’id d’une pièce quand l’API réordonne ou retire un capteur', async () => {
        const avant = await charger(reponse([capteur(), chambre()]));
        const apres = await charger(reponse([chambre()]));
        expect(apres.rooms[0].id).toBe(avant.rooms[1].id);
    });

    it('nomme « Pièce N » un capteur sans nom', async () => {
        const { rooms } = await charger(reponse([capteur(), capteur({ nom: undefined })]));
        expect(rooms[1].name).toBe('Pièce 2');
    });

    it('écarte les pièces sans historique de température', async () => {
        const { rooms } = await charger(reponse([
            capteur({ historiqueTemperature: [] }),
            capteur({ historiqueTemperature: null }),
            capteur({ historiqueTemperature: undefined, nom: 'x' }),
            chambre(),
        ]));
        expect(rooms.map((r) => r.name)).toEqual(['Chambre Est']);
    });

    it('accepte un historique d’humidité absent', async () => {
        const room = await uneP({ historiqueHumidite: undefined });
        expect(room.current.humidity).toBe(49);
        expect(room.history.every((h) => h.humidity === null)).toBe(true);
    });

    it('met l’humidité à null sans historique ni moyenne', async () => {
        const room = await uneP({ historiqueHumidite: [], moyenneHumidite: undefined });
        expect(room.current.humidity).toBeNull();
    });

    it('prend la moyenne de pression sans historique', async () => {
        expect((await uneP({ historiquePression: [] })).pressure).toBe(1014.2);
    });

    it('met la pression à null sans aucune donnée de pression', async () => {
        expect((await uneP({ historiquePression: [], moyennePression: null })).pressure).toBeNull();
    });

    it('garde une valeur 0 ou négative venant de l’historique', async () => {
        const room = await uneP({
            historiqueTemperature: serie(['06:00:00', '-3.5'], ['07:00:00', '0']),
            historiqueHumidite: serie(['07:00:00', 0]),
        });
        expect(room.current.temperature).toBe(0);
        expect(room.history.map((h) => h.temperature)).toEqual([-3.5, 0]);
    });

    it('accepte une heure sans secondes', async () => {
        const room = await uneP({ historiqueTemperature: serie(['09:45', '21']) });
        expect(room.current.timestamp).toBe(new Date(2026, 5, 10, 9, 45).toISOString());
    });

    it('renvoie une liste vide quand l’API n’a aucun capteur', async () => {
        expect(await charger(reponse([]))).toEqual({ rooms: [], exterior: null });
    });

    it('date l’historique d’un jour passé de ce jour', async () => {
        const jour = new Date(2026, 4, 20);
        const { rooms, exterior } = await charger(reponse(), jour);
        expect(rooms[0].current.timestamp).toBe(new Date(2026, 4, 20, 14, 30).toISOString());
        expect(exterior.history[0].timestamp).toBe(new Date(2026, 4, 20, 0, 0).toISOString());
    });

    it('apparie température et humidité par heure, pas par position', async () => {
        const room = await uneP({
            historiqueTemperature: serie(['08:00:00', '20'], ['09:00:00', '21'], ['09:00:00', '22'], ['10:00:00', '23']),
            historiqueHumidite: serie(['09:00:00', '50'], ['09:00:00', '51'], ['10:00:00', '52']),
        });
        expect(room.history.map((h) => h.humidity)).toEqual([null, 50, 51, 52]);
    });

    it('ne transforme pas une valeur null, vide ou illisible en 0', async () => {
        const room = await uneP({
            historiqueTemperature: serie(['06:00:00', '18'], ['07:00:00', null], ['08:00:00', ''], ['09:00:00', 'x']),
            historiqueHumidite: serie(['06:00:00', null]),
            moyenneHumidite: '',
            historiquePression: [],
            moyennePression: null,
        });
        expect(room.history.map((h) => h.temperature)).toEqual([18]);
        expect(room.current.humidity).toBeNull();
        expect(room.pressure).toBeNull();
    });

    it('garde une moyenne numérique à 0', async () => {
        const room = await uneP({ historiqueHumidite: [], moyenneHumidite: 0, historiquePression: [], moyennePression: 0 });
        expect(room.current.humidity).toBe(0);
        expect(room.pressure).toBe(0);
    });

    it('ignore les points et les capteurs mal formés au lieu de tout rejeter', async () => {
        const { rooms } = await charger(reponse([null, capteur({
            historiqueTemperature: [null, { valeur: 1 }, { heure: 12, valeur: 1 }, { heure: 'zz', valeur: 1 }, { heure: '12:00:00', valeur: '19' }],
        })]));
        expect(rooms).toHaveLength(1);
        expect(rooms[0].history.map((h) => h.temperature)).toEqual([19]);
    });

    it('borne un historique démesuré', async () => {
        const room = await uneP({ historiqueTemperature: Array(200000).fill({ heure: '12:00:00', valeur: 20 }) });
        expect(room.history).toHaveLength(5000);
    });
});

describe('extérieur', () => {
    it('lit les données extérieures sur le premier capteur', async () => {
        const { exterior } = await charger(reponse());
        expect(exterior.current).toEqual({
            temperature: 23.6,
            humidity: 41,
            timestamp: new Date(2026, 5, 10, 14, 30).toISOString(),
        });
        expect(exterior.history.map((h) => [h.temperature, h.humidity])).toEqual([[11.2, 88], [14, 75], [23.6, 41]]);
    });

    it('les lit même si le premier capteur est écarté des pièces', async () => {
        const { rooms, exterior } = await charger(reponse([capteur({ historiqueTemperature: [] })]));
        expect(rooms).toEqual([]);
        expect(exterior.current.temperature).toBe(23.6);
    });

    it('vaut null sans historique de température extérieure', async () => {
        const { exterior } = await charger(reponse([capteur({ historiqueTemperatureExterieur: [] })]));
        expect(exterior).toBeNull();
    });

    it('garde l’humidité à null si sa série manque', async () => {
        const { exterior } = await charger(reponse([capteur({ historiqueHumiditesExterieur: undefined })]));
        expect(exterior.current.humidity).toBeNull();
        expect(exterior.history).toHaveLength(3);
    });
});

describe('erreurs', () => {
    it.each([404, 500, 503])('rejette avec le code HTTP %i', async (status) => {
        global.fetch = jest.fn(async () => reponseHttp({}, status));
        await expect(fetchData(new Date())).rejects.toThrow(`Erreur API: ${status}`);
    });

    it.each([[{}], [null], [{ donneesRetour: 'non' }], [{ donneesRetour: {} }]])('rejette le format %j', async (json) => {
        await expect(charger(json)).rejects.toThrow('Format inattendu');
    });

    it('propage l’erreur réseau et l’erreur de JSON', async () => {
        global.fetch = jest.fn(async () => { throw new TypeError('Network request failed'); });
        await expect(fetchData(new Date())).rejects.toThrow('Network request failed');
        global.fetch = jest.fn(async () => ({ ok: true, json: async () => { throw new SyntaxError('JSON invalide'); } }));
        await expect(fetchData(new Date())).rejects.toThrow('JSON invalide');
    });

    it('abandonne une requête sans réponse au bout de 8 s', async () => {
        global.fetch = jest.fn((url, { signal }) => new Promise((_, rejeter) => {
            signal.addEventListener('abort', () => rejeter(new Error('abort')));
        }));
        let erreur;
        fetchData(new Date()).catch((e) => { erreur = e; });
        await jest.advanceTimersByTimeAsync(7999);
        expect(erreur).toBeUndefined();
        await jest.advanceTimersByTimeAsync(1);
        expect(erreur.message).toBe('abort');
    });
});
