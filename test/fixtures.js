// Réponses factices au format de l'API : { donneesRetour: [capteur, ...] }.
export const serie = (...points) => points.map(([heure, valeur]) => ({ heure, valeur }));

export const EXTERIEUR = {
    historiqueTemperatureExterieur: serie(['00:00:00', '11.2'], ['08:00:00', '14.0'], ['14:30:00', '23.6']),
    historiqueHumiditesExterieur: serie(['00:00:00', '88'], ['08:00:00', '75'], ['14:30:00', '41']),
};

export const capteur = (over = {}) => ({
    nom: 'Salon',
    moyenneTemperature: '20.8',
    historiqueTemperature: serie(['00:00:00', '19.4'], ['08:15:00', '20.1'], ['14:30:00', '22.9']),
    moyenneHumidite: '49',
    historiqueHumidite: serie(['00:00:00', '55'], ['08:15:00', '50'], ['14:30:00', '43']),
    moyennePression: '1014.2',
    historiquePression: serie(['00:00:00', '1012.0'], ['14:30:00', '1016.4']),
    ...EXTERIEUR,
    ...over,
});

export const chambre = (over = {}) =>
    capteur({
        nom: 'Chambre Est',
        historiqueTemperature: serie(['07:00:00', '18.0'], ['13:00:00', '18.5']),
        historiqueHumidite: serie(['07:00:00', '60'], ['13:00:00', '58']),
        historiquePression: [],
        moyennePression: undefined,
        ...over,
    });

export const reponse = (capteurs = [capteur(), chambre()]) => ({ donneesRetour: capteurs });

export const reponseHttp = (json, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => json,
});

// Installe un faux fetch ; `repondre(date)` renvoie le JSON du jour demandé.
export function fauxServeur(repondre = () => reponse()) {
    global.fetch = jest.fn(async (url) => reponseHttp(await repondre(url.split('?date=')[1])));
    return global.fetch;
}

export const datesDemandees = () => global.fetch.mock.calls.map(([u]) => u.split('?date=')[1]);
