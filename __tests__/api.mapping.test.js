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

    // Format actuel : à mettre à jour avec BF3, en convertissant les ids déjà enregistrés par les widgets.
    it('format actuel de l’id : nom en minuscules, tirets, puis position', async () => {
        const { rooms } = await charger(reponse([capteur(), chambre(), capteur({ nom: '' })]));
        expect(rooms.map((r) => r.id)).toEqual(['salon-0', 'chambre-est-1', 'piece-2']);
    });

    test.todo('l’id d’une pièce ne change pas quand l’API réordonne ou retire un capteur (C1 : il contient la position)');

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

    test.todo('l’historique d’un jour passé est daté de ce jour (M5 : il est daté d’aujourd’hui)');
    test.todo('température et humidité sont appariées par heure (m1 : appariées par position)');
    test.todo('une valeur null ou vide ne devient pas 0 (m2 : Number(null) et Number("") valent 0)');
    test.todo('une moyenne à 0 numérique n’est pas traitée comme absente (m2)');
    test.todo('un point sans heure est ignoré au lieu de faire échouer toute la réponse (M5)');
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

    test.todo('une requête sans réponse est abandonnée au bout de 8 s (BF-D12 : aucun délai maximal)');
});
