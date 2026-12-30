import { fetchData } from '../src/services/api';
import { API_URL } from '../src/config';
import { fauxServeur } from '../test/fixtures';

it('l’API est jointe par son nom .home, sur le port 80, jamais par une adresse IP', () => {
    expect(API_URL).toMatch(/^http:\/\/[a-z-]+\.home\/api$/);
});

describe('fetchData : requête', () => {
    beforeEach(() => fauxServeur());

    it('appelle l’URL choisie avec la date locale au format AAAA-MM-JJ', async () => {
        await fetchData(new Date(2026, 0, 5, 0, 5));
        expect(global.fetch.mock.calls[0][0]).toBe(`${API_URL}?date=2026-01-05`);
    });

    it('garde le jour local juste avant minuit', async () => {
        await fetchData(new Date(2026, 11, 31, 23, 59));
        expect(global.fetch.mock.calls[0][0]).toMatch(/\?date=2026-12-31$/);
    });
});
