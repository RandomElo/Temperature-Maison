import * as Network from 'expo-network';
import { getURL, fetchData } from '../src/services/api';
import { fauxServeur } from '../test/fixtures';

// Adresse factice qui déclenche la détection du réseau local.
const IP_LAN = ['192', '168', '1', '250'].join('.');

// Comportement actuel : à remplacer quand l'adresse .home (BF1) sera en place.
describe('getURL (choix LAN ou Tailscale)', () => {
    const urlPour = async (ip) => {
        Network.getIpAddressAsync.mockResolvedValueOnce(ip);
        return getURL();
    };

    it('renvoie une adresse différente sur le réseau local et à l’extérieur', async () => {
        const lan = await urlPour(IP_LAN);
        const dehors = await urlPour('203.0.113.7');
        expect(lan).not.toBe(dehors);
        expect(lan).toMatch(/^http:\/\/.+\/api$/);
        expect(dehors).toMatch(/^http:\/\/.+\/api$/);
    });

    it('retombe sur l’adresse extérieure si l’IP est vide ou illisible', async () => {
        const dehors = await urlPour('203.0.113.7');
        expect(await urlPour(null)).toBe(dehors);
        expect(await urlPour('')).toBe(dehors);
        Network.getIpAddressAsync.mockRejectedValueOnce(new Error('indisponible'));
        expect(await getURL()).toBe(dehors);
    });
});

describe('fetchData : requête', () => {
    beforeEach(() => fauxServeur());

    it('appelle l’URL choisie avec la date locale au format AAAA-MM-JJ', async () => {
        await fetchData(new Date(2026, 0, 5, 0, 5));
        const url = await getURL();
        expect(global.fetch.mock.calls[0][0]).toBe(`${url}?date=2026-01-05`);
    });

    it('garde le jour local juste avant minuit', async () => {
        await fetchData(new Date(2026, 11, 31, 23, 59));
        expect(global.fetch.mock.calls[0][0]).toMatch(/\?date=2026-12-31$/);
    });
});
