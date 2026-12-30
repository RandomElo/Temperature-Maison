import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { ActivityIndicator, AppState } from 'react-native';
import useColorScheme from 'react-native/Libraries/Utilities/useColorScheme';
import { Path } from 'react-native-svg';
import App from '../App';
import * as api from '../src/services/api';
import DayChart from '../src/components/DayChart';
import { capteur, chambre, reponse, serie, fauxServeur, reponseHttp, datesDemandees } from '../test/fixtures';

const MAINTENANT = new Date(2026, 5, 10, 14, 40);

// Laisse se terminer les promesses en attente et les rendus différés.
const vider = () => act(async () => { await jest.advanceTimersByTimeAsync(20); });
const afficher = async () => {
    render(<App />);
    await vider();
};
const appuyer = async (cible) => {
    fireEvent.press(cible);
    await vider();
};
// Le nom d'une pièce figure dans la barre du bas et, pour la pièce choisie, dans le titre.
const dansLaBarre = (nom) => screen.getAllByText(nom).at(-1);
const titreEst = (nom) => expect(screen.getAllByText(nom)).toHaveLength(2);

// Simule les passages au premier et à l'arrière-plan.
const ecouterEtat = () => {
    const ecouteurs = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, f) => {
        ecouteurs.push(f);
        return { remove: () => ecouteurs.splice(ecouteurs.indexOf(f), 1) };
    });
    return async (etat) => {
        await act(async () => { [...ecouteurs].forEach((f) => f(etat)); });
        await vider();
    };
};

beforeEach(() => {
    useColorScheme.mockReturnValue('light');
    jest.useFakeTimers().setSystemTime(MAINTENANT);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    fauxServeur();
});
afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe('états', () => {
    it('affiche le squelette tant que rien n’est arrivé', async () => {
        global.fetch = jest.fn(() => new Promise(() => {}));
        await afficher();
        expect(screen.getByLabelText('Chargement')).toBeTruthy();
        expect(screen.queryByText('Aujourd\'hui')).toBeNull();
    });

    it('affiche la première pièce, ses valeurs et l’heure de mise à jour', async () => {
        await afficher();
        expect(screen.queryByLabelText('Chargement')).toBeNull();
        titreEst('Salon');
        expect(screen.getByText('Mis à jour à 14:40')).toBeTruthy();
        expect(screen.getByText('43 %')).toBeTruthy();
        expect(screen.getByText('1016,4 hPa')).toBeTruthy();
        expect(screen.getByText('min 19,4° · max 22,9°')).toBeTruthy();
        expect(screen.getByText('Aujourd\'hui')).toBeTruthy();
        expect(screen.getByText('Température (°C)')).toBeTruthy();
        expect(screen.getByText('Humidité (%)')).toBeTruthy();
    });

    it('liste les pièces puis « Dehors » avec leur température', async () => {
        await afficher();
        expect(screen.getByText('Chambre Est')).toBeTruthy();
        expect(screen.getByText('Dehors')).toBeTruthy();
        expect(screen.getByText('18,5°')).toBeTruthy();
        expect(screen.getByText('23,6°')).toBeTruthy();
    });

    it('change de pièce au toucher, sans pression si la pièce n’en a pas', async () => {
        await afficher();
        await appuyer(dansLaBarre('Chambre Est'));
        titreEst('Chambre Est');
        expect(screen.getByText('58 %')).toBeTruthy();
        expect(screen.queryByText('Pression')).toBeNull();
        expect(datesDemandees()).toHaveLength(1);
    });

    it('affiche « Dehors » sans pression', async () => {
        await afficher();
        await appuyer(dansLaBarre('Dehors'));
        titreEst('Dehors');
        expect(screen.getByText('41 %')).toBeTruthy();
        expect(screen.queryByText('Pression')).toBeNull();
    });

    it('n’affiche pas « Dehors » sans données extérieures', async () => {
        fauxServeur(() => reponse([capteur({ historiqueTemperatureExterieur: [] })]));
        await afficher();
        expect(screen.queryByText('Dehors')).toBeNull();
    });

    it('affiche « Aucune donnée. » quand l’API ne renvoie rien', async () => {
        fauxServeur(() => reponse([]));
        await afficher();
        expect(screen.getByText('Station météo')).toBeTruthy();
        expect(screen.getByText('Aucune donnée.')).toBeTruthy();
        expect(screen.queryByText('Jour')).toBeNull();
    });

    it('affiche « – » pour une humidité inconnue', async () => {
        fauxServeur(() => reponse([capteur({ historiqueHumidite: [], moyenneHumidite: undefined })]));
        await afficher();
        expect(screen.getByText('– %')).toBeTruthy();
    });

    it('affiche l’échec HTTP', async () => {
        global.fetch = jest.fn(async () => reponseHttp({}, 500));
        await afficher();
        expect(screen.getAllByText('Échec de la récupération : Erreur API: 500').length).toBeGreaterThan(0);
        expect(screen.queryByLabelText('Chargement')).toBeNull();
    });

    it('annonce un serveur injoignable', async () => {
        global.fetch = jest.fn(async () => { throw new TypeError('fetch failed'); });
        await afficher();
        expect(screen.getAllByText(/Impossible de se connecter au serveur/).length).toBeGreaterThan(0);
        expect(screen.queryByText(/https?:|\.home/)).toBeNull();
    });

    it('reconnaît « Network request failed » comme un serveur injoignable', async () => {
        global.fetch = jest.fn(async () => { throw new TypeError('Network request failed'); });
        await afficher();
        expect(screen.getAllByText(/Impossible de se connecter au serveur/).length).toBeGreaterThan(0);
    });

    it('garde les valeurs si une actualisation échoue, puis efface l’erreur', async () => {
        await afficher();
        global.fetch = jest.fn(async () => reponseHttp({}, 502));
        await appuyer(screen.getByLabelText('Actualiser'));
        expect(screen.getByText('Échec de la récupération : Erreur API: 502')).toBeTruthy();
        expect(screen.getByText('43 %')).toBeTruthy();
        fauxServeur();
        await appuyer(screen.getByLabelText('Actualiser'));
        expect(screen.queryByText(/Échec/)).toBeNull();
        expect(screen.getByText(/Mis à jour à/)).toBeTruthy();
    });
});

describe('actualisation', () => {
    it('recharge toutes les 5 minutes et garde la pièce choisie', async () => {
        await afficher();
        await appuyer(dansLaBarre('Chambre Est'));
        await act(async () => { await jest.advanceTimersByTimeAsync(5 * 60000); });
        expect(datesDemandees()).toEqual(['2026-06-10', '2026-06-10']);
        titreEst('Chambre Est');
        expect(screen.getByText('Mis à jour à 14:45')).toBeTruthy();
    });

    it('arrête l’intervalle au démontage', async () => {
        await afficher();
        screen.unmount();
        await act(async () => { await jest.advanceTimersByTimeAsync(20 * 60000); });
        expect(datesDemandees()).toHaveLength(1);
    });

    it('ne demande rien en arrière-plan et actualise au retour', async () => {
        const changer = ecouterEtat();
        await afficher();
        await changer('background');
        await act(async () => { await jest.advanceTimersByTimeAsync(20 * 60000); });
        expect(datesDemandees()).toHaveLength(1);
        await changer('active');
        expect(datesDemandees()).toHaveLength(2);
    });
});

describe('changement de jour', () => {
    const parDate = (date) => reponse([capteur({ historiqueTemperature: serie(['12:00:00', String(Number(date.slice(-2)))]) })]);
    beforeEach(() => fauxServeur(parDate));
    const desactive = () => screen.getByLabelText('Jour suivant').props.accessibilityState?.disabled;

    it('recule d’un jour puis de deux, avec le bon libellé', async () => {
        await afficher();
        await appuyer(screen.getByLabelText('Jour précédent'));
        expect(screen.getByText('Hier')).toBeTruthy();
        expect(screen.getAllByText('9,0°').length).toBeGreaterThan(0);
        expect(desactive()).toBeFalsy();
        await appuyer(screen.getByLabelText('Jour précédent'));
        expect(screen.getByText(new Date(2026, 5, 8).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }))).toBeTruthy();
        expect(datesDemandees()).toEqual(['2026-06-10', '2026-06-09', '2026-06-08']);
    });

    it('revient à aujourd’hui sans jamais dépasser', async () => {
        await afficher();
        expect(desactive()).toBe(true);
        await appuyer(screen.getByLabelText('Jour suivant'));
        expect(datesDemandees()).toHaveLength(1);
        await appuyer(screen.getByLabelText('Jour précédent'));
        await appuyer(screen.getByLabelText('Jour suivant'));
        expect(screen.getByText('Aujourd\'hui')).toBeTruthy();
        expect(desactive()).toBe(true);
    });

    it('ouvre le sélecteur, borné à aujourd’hui, et charge la date choisie', async () => {
        await afficher();
        await appuyer(screen.getByText('Aujourd\'hui'));
        const picker = screen.UNSAFE_getByType('DateTimePicker');
        expect(picker.props.maximumDate.toDateString()).toBe(MAINTENANT.toDateString());
        await act(async () => picker.props.onChange({}, new Date(2026, 4, 20, 17, 0)));
        await vider();
        expect(screen.UNSAFE_queryByType('DateTimePicker')).toBeNull();
        expect(datesDemandees().at(-1)).toBe('2026-05-20');
    });

    it('ramène une date future à aujourd’hui et ignore une annulation', async () => {
        await afficher();
        await appuyer(screen.getByText('Aujourd\'hui'));
        await act(async () => screen.UNSAFE_getByType('DateTimePicker').props.onChange({}, undefined));
        await appuyer(screen.getByText('Aujourd\'hui'));
        await act(async () => screen.UNSAFE_getByType('DateTimePicker').props.onChange({}, new Date(2026, 7, 1)));
        await vider();
        expect(screen.getByText('Aujourd\'hui')).toBeTruthy();
        expect(datesDemandees().every((d) => d === '2026-06-10')).toBe(true);
    });

    it('ignore la réponse lente d’un jour qui n’est plus affiché', async () => {
        await afficher();
        let liberer;
        const attente = new Promise((r) => { liberer = r; });
        fauxServeur(async (date) => { if (date === '2026-06-09') await attente; return parDate(date); });
        await appuyer(screen.getByLabelText('Jour précédent'));
        await appuyer(screen.getByLabelText('Jour précédent'));
        await act(async () => { liberer(); });
        await vider();
        expect(screen.getAllByText('8,0°').length).toBeGreaterThan(0);
        expect(screen.queryByText('9,0°')).toBeNull();
    });
});

describe('mode 7 jours', () => {
    // Le cache des jours passés survit d'un test à l'autre : chaque test utilise son propre mois.
    let mois = 0;
    const iso = (jour) => {
        const d = new Date(2026, mois, jour);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const nomJour = (jour) => new Date(2026, mois, jour)
        .toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }).replace('.', '');
    beforeEach(() => {
        mois += 1;
        jest.setSystemTime(new Date(2026, mois, 10, 14, 40));
    });

    it('charge la semaine seulement quand on l’ouvre, avec 7 puces', async () => {
        await afficher();
        expect(datesDemandees()).toHaveLength(1);
        await appuyer(screen.getByText('7 jours'));
        expect(datesDemandees()).toHaveLength(8);
        expect(screen.getByText('Température par heure (°C)')).toBeTruthy();
        expect(screen.getAllByText(/^(lun|mar|mer|jeu|ven|sam|dim) \d+$/)).toHaveLength(7);
        expect(screen.queryByText('Humidité (%)')).toBeNull();
    });

    it('revient au mode Jour', async () => {
        await afficher();
        await appuyer(screen.getByText('7 jours'));
        await appuyer(screen.getByText('Jour'));
        expect(screen.getByText('Humidité (%)')).toBeTruthy();
        expect(screen.queryByText('Température par heure (°C)')).toBeNull();
    });

    it('suit la date choisie', async () => {
        await afficher();
        await appuyer(screen.getByText('7 jours'));
        global.fetch.mockClear();
        await appuyer(screen.getByLabelText('Jour précédent'));
        expect(datesDemandees()).toContain(iso(3));
        expect(screen.getByText(nomJour(9))).toBeTruthy();
        expect(screen.queryByText(nomJour(10))).toBeNull();
    });

    it('affiche « Aucune donnée » si les 7 jours échouent', async () => {
        await afficher();
        global.fetch = jest.fn(async () => reponseHttp({}, 500));
        await appuyer(screen.getByText('7 jours'));
        expect(screen.getByText('Aucune donnée')).toBeTruthy();
    });

    it('trace aussi la semaine de « Dehors »', async () => {
        await afficher();
        await appuyer(dansLaBarre('Dehors'));
        await appuyer(screen.getByText('7 jours'));
        expect(screen.queryByText('Aucune donnée')).toBeNull();
        expect(screen.getAllByText(/^(lun|mar|mer|jeu|ven|sam|dim) \d+$/)).toHaveLength(7);
    });

    it('retrouve la pièce par son nom même si l’ordre change selon le jour', async () => {
        fauxServeur((date) => reponse(date === iso(10) ? [capteur(), chambre()] : [chambre(), capteur()]));
        await afficher();
        await appuyer(screen.getByText('7 jours'));
        const { series } = screen.UNSAFE_root.findAll((n) => n.props.series)[0].props;
        expect(series.map((s) => s.values[14])).toEqual(Array(7).fill(22.9));
    });

    const graphe = () => screen.UNSAFE_root.findAll((n) => n.props.series)[0];
    const series = () => graphe().props.series;
    const attendre5min = () => act(async () => { await jest.advanceTimersByTimeAsync(5 * 60000); });

    it('recharge la semaine après 5 min en redemandant seulement aujourd’hui', async () => {
        await afficher();
        await appuyer(screen.getByText('7 jours'));
        global.fetch.mockClear();
        await attendre5min();
        expect(datesDemandees()).toEqual([iso(10), iso(10)]);
    });

    it('sur un jour passé, l’intervalle ne redemande que ce jour', async () => {
        await afficher();
        await appuyer(screen.getByLabelText('Jour précédent'));
        await appuyer(screen.getByText('7 jours'));
        global.fetch.mockClear();
        await attendre5min();
        expect(datesDemandees()).toEqual([iso(9)]);
    });

    it('oublie les jours passés gardés en mémoire au retour au premier plan', async () => {
        const changer = ecouterEtat();
        await afficher();
        await appuyer(screen.getByText('7 jours'));
        await changer('background');
        global.fetch.mockClear();
        await changer('active');
        expect([...new Set(datesDemandees())].sort()).toEqual([4, 5, 6, 7, 8, 9, 10].map(iso));
    });

    it('sur un jour passé, l’actualisation ne recharge pas la semaine', async () => {
        const fetchWeek = jest.spyOn(api, 'fetchWeek');
        await afficher();
        await appuyer(screen.getByLabelText('Jour précédent'));
        await appuyer(screen.getByText('7 jours'));
        await attendre5min();
        expect(fetchWeek).toHaveBeenCalledTimes(1);
    });

    it('au retour, recharge aussi la semaine d’un jour passé', async () => {
        const changer = ecouterEtat();
        await afficher();
        await appuyer(screen.getByLabelText('Jour précédent'));
        await appuyer(screen.getByText('7 jours'));
        await changer('background');
        global.fetch.mockClear();
        await changer('active');
        expect([...new Set(datesDemandees())].sort()).toEqual([3, 4, 5, 6, 7, 8, 9].map(iso));
    });

    it('montre un indicateur au premier chargement, puis garde le graphique aux rechargements', async () => {
        await afficher();
        let liberer;
        const attente = new Promise((r) => { liberer = r; });
        fauxServeur(async () => { await attente; return reponse(); });
        await appuyer(screen.getByText('7 jours'));
        expect(graphe()).toBeUndefined();
        expect(screen.UNSAFE_getAllByType(ActivityIndicator)).toHaveLength(1);
        await act(async () => { liberer(); });
        await vider();
        expect(graphe()).toBeDefined();
        expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
        fauxServeur(() => new Promise(() => {}));
        await appuyer(screen.getByLabelText('Jour précédent'));
        expect(graphe()).toBeDefined();
    });

    it('fait la moyenne par heure et laisse null les heures sans mesure', async () => {
        fauxServeur(() => reponse([capteur({
            historiqueTemperature: serie(['08:00:00', '20'], ['08:30:00', '21'], ['08:59:00', '22'], ['23:00:00', '18']),
        })]));
        await afficher();
        await appuyer(screen.getByText('7 jours'));
        const attendu = Array(24).fill(null);
        attendu[8] = 21;
        attendu[23] = 18;
        expect(series().map((x) => x.values)).toEqual(Array(7).fill(attendu));
    });

    it('donne pour « Dehors » les moyennes extérieures de chaque jour, vides pour un jour en échec', async () => {
        global.fetch = jest.fn(async (url) => (url.endsWith(iso(7)) ? reponseHttp({}, 500) : reponseHttp(reponse())));
        await afficher();
        await appuyer(dansLaBarre('Dehors'));
        await appuyer(screen.getByText('7 jours'));
        const attendu = Array(24).fill(null);
        attendu[0] = 11.2;
        attendu[8] = 14;
        attendu[14] = 23.6;
        expect(series()).toHaveLength(7);
        series().forEach((x, i) => expect(x.values).toEqual(i === 3 ? Array(24).fill(null) : attendu));
    });
});

describe('pièce choisie et changement de jour', () => {
    const bureau = () => capteur({ nom: 'Bureau' });

    it('reste sur « Chambre Est » quand les autres capteurs changent d’ordre autour d’elle', async () => {
        fauxServeur((d) => reponse(d === '2026-06-10' ? [capteur(), chambre(), bureau()] : [bureau(), chambre(), capteur()]));
        await afficher();
        await appuyer(dansLaBarre('Chambre Est'));
        await appuyer(screen.getByLabelText('Jour précédent'));
        titreEst('Chambre Est');
        expect(screen.getByText('58 %')).toBeTruthy();
    });

    it('reste sur « Chambre Est » quand elle change de position d’un jour à l’autre', async () => {
        fauxServeur((d) => reponse(d === '2026-06-10' ? [capteur(), chambre()] : [chambre(), capteur()]));
        await afficher();
        await appuyer(dansLaBarre('Chambre Est'));
        await appuyer(screen.getByLabelText('Jour précédent'));
        titreEst('Chambre Est');
    });
});

describe('alerte de données anciennes (dernière mesure à 14:30)', () => {
    const aLHeure = async (h, m) => {
        jest.setSystemTime(new Date(2026, 5, 10, h, m));
        await afficher();
    };
    const alerte = () => screen.queryByLabelText('Données anciennes');

    it('est absente à 29 min', async () => {
        await aLHeure(14, 59);
        expect(alerte()).toBeNull();
    });

    it('apparaît à 31 min', async () => {
        await aLHeure(15, 1);
        expect(alerte()).not.toBeNull();
    });

    it('n’apparaît pas sur un jour passé', async () => {
        await aLHeure(18, 0);
        await appuyer(screen.getByLabelText('Jour précédent'));
        expect(alerte()).toBeNull();
    });
});

describe('cadran', () => {
    const LONGUEUR = 77 * 1.5 * Math.PI;
    const arcs = () => screen.UNSAFE_getAllByType(Path).filter((p) => p.props.strokeWidth === '12');
    const part = () => {
        const [, valeur] = arcs();
        if (!valeur) return 0;
        expect(valeur.props.strokeDasharray[1]).toBeCloseTo(LONGUEUR);
        return valeur.props.strokeDasharray[0] / LONGUEUR;
    };
    const avec = async (temperature) => {
        fauxServeur(() => reponse([capteur({ historiqueTemperature: serie(['14:30:00', String(temperature)]) })]));
        await afficher();
    };

    it.each([[14, 0], [17.5, 0.25], [21, 0.5], [28, 1], [35, 1], [10, 0]])('pièce à %s° : arc rempli à %s (bornes 14 à 28)', async (t, attendu) => {
        await avec(t);
        expect(part()).toBeCloseTo(attendu);
        expect(arcs()).toHaveLength(attendu === 0 ? 1 : 2);
    });

    it.each([[-20, 0], [-15, 0], [12.5, 0.5], [40, 1], [45, 1]])('dehors à %s° : arc rempli à %s (bornes -15 à 40)', async (t, attendu) => {
        fauxServeur(() => reponse([capteur({ historiqueTemperatureExterieur: serie(['14:30:00', String(t)]) })]));
        await afficher();
        await appuyer(dansLaBarre('Dehors'));
        expect(part()).toBeCloseTo(attendu);
        expect(arcs()).toHaveLength(attendu === 0 ? 1 : 2);
    });
});

describe('garde-fous d’affichage', () => {
    it('montre un écran de reprise au lieu de planter', async () => {
        const fmt = jest.spyOn(Date.prototype, 'toLocaleTimeString').mockImplementation(() => { throw new Error('cassé'); });
        await afficher();
        expect(screen.getByText('Affichage impossible')).toBeTruthy();
        fmt.mockRestore();
        await appuyer(screen.getByText('Réessayer'));
        titreEst('Salon');
    });
});

// Palettes figées : un découpage d'App.js ne doit changer aucune couleur.
describe('thème', () => {
    const CLAIR = { bg: '#EEF1F0', surface: '#FFFFFF', surface2: '#F5F7F6', ink: '#16201D', muted: '#5B6B65', line: '#D9E0DD', temp: '#C24E22', hum: '#1E7A8C', good: '#2E8B57', warn: '#C79A1E' };
    const SOMBRE = { bg: '#0D1210', surface: '#161F1C', surface2: '#1B2521', ink: '#E7EDE9', muted: '#8CA098', line: '#28332F', temp: '#F0824A', hum: '#54C6DA', good: '#4FBE85', warn: '#E0B84C' };

    it.each([['light', CLAIR], ['dark', SOMBRE]])('%s : palette transmise aux graphiques et appliquée à l’écran', async (theme, palette) => {
        useColorScheme.mockReturnValue(theme);
        await afficher();
        const graphes = screen.UNSAFE_getAllByType(DayChart);
        expect(graphes[0].props.colors).toEqual(palette);
        expect(graphes.map((g) => g.props.color)).toEqual([palette.temp, palette.hum]);
        const titre = screen.getAllByText('Salon')[0];
        expect(titre).toHaveStyle({ color: palette.ink });
        expect(screen.UNSAFE_root.findAll((n) => [n.props.style].flat(3).some((x) => x?.backgroundColor === palette.bg)).length).toBeGreaterThan(0);
    });
});

