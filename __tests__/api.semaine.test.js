import { capteur, reponse, serie, fauxServeur, reponseHttp, datesDemandees } from '../test/fixtures';

let fetchWeek;
const AUJOURDHUI = new Date(2026, 5, 10, 0, 0);

beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 5, 10, 15, 0));
    // Nouveau module à chaque test : le cache des jours passés repart vide.
    jest.isolateModules(() => { ({ fetchWeek } = require('../src/services/api')); });
    fauxServeur();
});
afterEach(() => jest.useRealTimers());

const jour = (date) => reponse([capteur({ historiqueTemperature: serie(['12:00:00', String(Number(date.slice(-2)))]) })]);

it('renvoie 7 jours du plus ancien au plus récent, à cheval sur deux mois', async () => {
    const semaine = await fetchWeek(new Date(2026, 2, 3));
    expect(semaine.map((j) => [j.date.getMonth() + 1, j.date.getDate()]))
        .toEqual([[2, 25], [2, 26], [2, 27], [2, 28], [3, 1], [3, 2], [3, 3]]);
    expect(datesDemandees()).toEqual(['2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02', '2026-03-03']);
});

it('franchit le passage à l’heure d’été sans sauter de jour', async () => {
    await fetchWeek(new Date(2026, 3, 1));
    expect(datesDemandees()).toEqual(['2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31', '2026-04-01']);
});

it('associe à chaque jour ses propres données', async () => {
    fauxServeur(jour);
    const semaine = await fetchWeek(AUJOURDHUI);
    expect(semaine.map((j) => j.data.rooms[0].current.temperature)).toEqual([4, 5, 6, 7, 8, 9, 10]);
});

it('met les jours passés en cache mais redemande toujours aujourd’hui', async () => {
    await fetchWeek(AUJOURDHUI);
    global.fetch.mockClear();
    const semaine = await fetchWeek(AUJOURDHUI);
    expect(datesDemandees()).toEqual(['2026-06-10']);
    expect(semaine.every((j) => j.data)).toBe(true);
});

it('ne demande que les jours manquants quand on recule d’un jour', async () => {
    await fetchWeek(AUJOURDHUI);
    global.fetch.mockClear();
    await fetchWeek(new Date(2026, 5, 9));
    expect(datesDemandees()).toEqual(['2026-06-03']);
});

it('met data à null pour un jour en échec, sans le mettre en cache', async () => {
    global.fetch = jest.fn(async (url) => (url.endsWith('2026-06-07') ? reponseHttp({}, 500) : reponseHttp(reponse())));
    const semaine = await fetchWeek(AUJOURDHUI);
    expect(semaine.map((j) => j.data === null)).toEqual([false, false, false, true, false, false, false]);
    fauxServeur();
    const suite = await fetchWeek(AUJOURDHUI);
    expect(datesDemandees()).toEqual(['2026-06-07', '2026-06-10']);
    expect(suite[3].data.rooms).toHaveLength(2);
});

it('ne rejette pas quand tout le serveur est injoignable', async () => {
    global.fetch = jest.fn(async () => { throw new TypeError('Network request failed'); });
    const semaine = await fetchWeek(AUJOURDHUI);
    expect(semaine.map((j) => j.data)).toEqual(Array(7).fill(null));
});

it('redemande le jour devenu « hier » après minuit seulement s’il n’était pas en cache', async () => {
    await fetchWeek(AUJOURDHUI);
    jest.setSystemTime(new Date(2026, 5, 11, 0, 5));
    global.fetch.mockClear();
    await fetchWeek(new Date(2026, 5, 11));
    expect(datesDemandees()).toEqual(['2026-06-10', '2026-06-11']);
});
