import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { widgetTaskHandler } from '../src/widgets/tachePieceWidget';
import { PieceWidget } from '../src/widgets/PieceWidget';
import { WidgetConfigScreen } from '../src/widgets/PieceWidgetConfig';
import { capteur, chambre, reponse, reponseHttp, fauxServeur } from '../test/fixtures';

const cle = (id) => `widget:${id}:roomId`;
const lancer = async (widgetAction, extra = {}) => {
    const renderWidget = jest.fn();
    await widgetTaskHandler({ widgetInfo: { widgetId: 12 }, widgetAction, renderWidget, ...extra });
    return renderWidget;
};
// Chaque dessin porte une version claire et une sombre ; Android choisit selon le système.
const props = (renderWidget, n = 0) => renderWidget.mock.calls[n][0].light.props;

beforeEach(async () => {
    jest.clearAllMocks();
    AsyncStorage.__store.clear();
    fauxServeur();
});

describe('widgetTaskHandler', () => {
    it.each(['WIDGET_ADDED', 'WIDGET_UPDATE', 'WIDGET_RESIZED'])('%s affiche la pièce enregistrée', async (action) => {
        await AsyncStorage.setItem(cle(12), 'chambre-est-1');
        const rendu = await lancer(action);
        expect(rendu).toHaveBeenCalledTimes(1);
        expect(rendu.mock.calls[0][0].light.type).toBe(PieceWidget);
        expect(rendu.mock.calls[0][0].dark.props.theme).toBe('dark');
        expect(props(rendu)).toMatchObject({ roomName: 'Chambre Est', temperature: 18.5, humidity: 58 });
        expect(props(rendu).lastUpdate).toBeInstanceOf(Date);
    });

    it('sans pièce enregistrée affiche « À configurer » sans appeler l’API', async () => {
        const rendu = await lancer('WIDGET_ADDED');
        expect(props(rendu)).toMatchObject({ roomName: 'À configurer', temperature: null, humidity: null });
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it('ignore la configuration d’un autre widget', async () => {
        await AsyncStorage.setItem(cle(13), 'salon-0');
        expect(props(await lancer('WIDGET_UPDATE')).roomName).toBe('À configurer');
    });

    it('signale une pièce introuvable', async () => {
        await AsyncStorage.setItem(cle(12), 'cave-4');
        expect(props(await lancer('WIDGET_UPDATE'))).toMatchObject({ roomName: 'Pièce introuvable', temperature: null });
    });

    it.each([
        ['réseau coupé', async () => { throw new TypeError('Network request failed'); }],
        ['HTTP 500', async () => reponseHttp({}, 500)],
        ['format inattendu', async () => reponseHttp({})],
    ])('signale « Erreur réseau » (%s)', async (_, fetch) => {
        await AsyncStorage.setItem(cle(12), 'salon-0');
        global.fetch = jest.fn(fetch);
        expect(props(await lancer('WIDGET_UPDATE'))).toMatchObject({ roomName: 'Erreur réseau', temperature: null, humidity: null });
    });

    it('actualise au clic REFRESH seulement', async () => {
        await AsyncStorage.setItem(cle(12), 'salon-0');
        expect(await lancer('WIDGET_CLICK', { clickAction: 'AUTRE' })).not.toHaveBeenCalled();
        expect(props(await lancer('WIDGET_CLICK', { clickAction: 'REFRESH' })).temperature).toBe(22.9);
    });

    it('WIDGET_DELETED n’efface que la configuration de ce widget', async () => {
        await AsyncStorage.setItem(cle(12), 'salon-0');
        await AsyncStorage.setItem(cle(13), 'salon-0');
        const rendu = await lancer('WIDGET_DELETED');
        expect(rendu).not.toHaveBeenCalled();
        expect([...AsyncStorage.__store.keys()]).toEqual([cle(13)]);
    });

    it('WIDGET_DELETED efface aussi les mesures gardées', async () => {
        await AsyncStorage.setItem(cle(12), 'salon');
        await lancer('WIDGET_UPDATE');
        await lancer('WIDGET_DELETED');
        expect([...AsyncStorage.__store.keys()]).toEqual([]);
    });

    it('au clic, annonce l’actualisation puis affiche les nouvelles mesures', async () => {
        await AsyncStorage.setItem(cle(12), 'salon');
        await lancer('WIDGET_UPDATE');
        const rendu = await lancer('WIDGET_CLICK', { clickAction: 'REFRESH' });
        expect([props(rendu).enCours, props(rendu, 1).enCours]).toEqual([true, undefined]);
    });

    it('réaffiche les dernières mesures, marquées hors ligne, si le serveur ne répond plus', async () => {
        await AsyncStorage.setItem(cle(12), 'salon');
        await lancer('WIDGET_UPDATE');
        global.fetch = jest.fn(async () => reponseHttp({}, 500));
        const p = props(await lancer('WIDGET_UPDATE'));
        expect(p).toMatchObject({ roomName: 'Salon', temperature: 22.9, horsLigne: true });
        expect(p.lastUpdate).toBeInstanceOf(Date);
    });

    it('garde les dernières mesures quand la pièce n’en a pas encore aujourd’hui', async () => {
        await AsyncStorage.setItem(cle(12), 'salon');
        await lancer('WIDGET_UPDATE');
        fauxServeur(() => reponse([]));
        expect(props(await lancer('WIDGET_UPDATE'))).toMatchObject({ roomName: 'Salon', temperature: 22.9 });
    });

    it('sait afficher « Dehors »', async () => {
        await AsyncStorage.setItem(cle(12), 'exterieur');
        expect(props(await lancer('WIDGET_UPDATE'))).toMatchObject({ roomName: 'Dehors', temperature: 23.6 });
    });

    it('ne fait rien pour une action inconnue', async () => {
        expect(await lancer('AUTRE')).not.toHaveBeenCalled();
    });

    it('convertit les anciens ids enregistrés sans reconfigurer le widget', async () => {
        await AsyncStorage.setItem(cle(12), 'chambre-est-1');
        expect(props(await lancer('WIDGET_UPDATE')).roomName).toBe('Chambre Est');
        expect(AsyncStorage.__store.get(cle(12))).toBe('chambre-est');
    });

    it('retrouve la pièce choisie après réordonnancement des capteurs', async () => {
        await AsyncStorage.setItem(cle(12), 'salon');
        fauxServeur(() => reponse([chambre(), capteur()]));
        expect(props(await lancer('WIDGET_UPDATE')).roomName).toBe('Salon');
    });
});

describe('PieceWidget', () => {
    const noeuds = (el, out = []) => {
        if (!el || typeof el !== 'object') return out;
        out.push(el);
        React.Children.forEach(el.props.children, (c) => noeuds(c, out));
        return out;
    };
    const arbre = (p) => noeuds(PieceWidget(p));
    const textes = (p) => arbre(p).map((n) => n.props.text).filter((t) => t != null);
    const svgs = (p) => arbre(p).filter((n) => n.type === 'SvgWidget').map((n) => n.props.svg);
    const mesures = { roomName: 'Salon', temperature: 22.94, humidity: 43.6, courbe: [19.4, 20.1, 22.9] };

    beforeEach(() => jest.useFakeTimers().setSystemTime(new Date(2026, 5, 10, 7, 10)));
    afterEach(() => jest.useRealTimers());

    it('affiche nom, température, bornes du jour, humidité et heure de la mesure', () => {
        expect(textes({ ...mesures, lastUpdate: new Date(2026, 5, 10, 7, 5) }))
            .toEqual(['Salon', '22,9°', 'min 19,4° · max 22,9°', '44 %', '07:05']);
        expect(svgs(mesures)).toHaveLength(3);
    });

    it('retire la courbe puis les bornes quand le widget est petit', () => {
        expect(svgs({ ...mesures, height: 150 })).toHaveLength(2);
        expect(textes({ ...mesures, height: 100 })).toEqual(['Salon', '22,9°', '44 %', '']);
    });

    it('donne à la courbe toute la hauteur d’un widget agrandi', () => {
        const courbe = arbre({ ...mesures, height: 300 }).filter((n) => n.type === 'SvgWidget')[1];
        expect(courbe.props.style.height).toBe(154);
        expect(courbe.props.svg).toContain('height="154"');
    });

    it('affiche des tirets sans mesure, mais garde un 0', () => {
        expect(textes({ roomName: 'x', temperature: null, humidity: null })).toEqual(expect.arrayContaining(['–', '– %']));
        expect(textes({ roomName: 'x', temperature: 0, humidity: 0 })).toEqual(expect.arrayContaining(['0,0°', '0 %']));
    });

    it('remplace les mesures par un message', () => {
        expect(textes({ roomName: 'Erreur réseau', message: 'Serveur injoignable', temperature: null, humidity: null }))
            .toEqual(['Erreur réseau', 'Serveur injoignable']);
    });

    it('dessine une série plate sans NaN', () => {
        expect(svgs({ ...mesures, courbe: [20, 20] })[1]).not.toMatch(/NaN|Infinity/);
    });

    it('signale en orange une mesure ancienne ou hors ligne', () => {
        const couleur = (p) => arbre(p).filter((n) => n.type === 'TextWidget').at(-1).props.style.color;
        const recent = { ...mesures, lastUpdate: new Date(2026, 5, 10, 7, 0) };
        expect(couleur(recent)).toBe('#5B6B65');
        expect(couleur({ ...recent, horsLigne: true })).toBe('#C79A1E');
        expect(couleur({ ...mesures, lastUpdate: new Date(2026, 5, 10, 6, 0) })).toBe('#C79A1E');
    });

    it('ajoute la date à une mesure qui n’est pas du jour', () => {
        const veille = { ...mesures, lastUpdate: new Date(2026, 5, 9, 23, 50) };
        expect(textes(veille).at(-1)).toBe('09/06 23:50');
        expect(textes({ ...veille, width: 110 }).at(-1)).toBe('09/06');
    });

    it('expose les actions OPEN_APP et REFRESH', () => {
        const actions = arbre(mesures).map((n) => n.props.clickAction).filter(Boolean);
        expect(actions).toEqual(['OPEN_APP', 'REFRESH']);
    });

    it('change de couleurs en thème sombre', () => {
        const fond = (theme) => PieceWidget({ ...mesures, theme }).props.style.backgroundColor;
        expect(fond('light')).toBe('#FFFFFF');
        expect(fond('dark')).toBe('#161F1C');
        expect(fond(undefined)).toBe(fond('light'));
    });
});

describe('écran de configuration', () => {
    const monter = async () => {
        const fns = { renderWidget: jest.fn(), setResult: jest.fn() };
        render(<WidgetConfigScreen widgetInfo={{ widgetId: 12 }} {...fns} />);
        await act(async () => {});
        return fns;
    };

    it('liste les pièces puis « Dehors » avec leurs valeurs', async () => {
        await monter();
        expect(screen.getByText('Salon')).toBeTruthy();
        expect(screen.getByText('Chambre Est')).toBeTruthy();
        expect(screen.getByText('22,9° · 43 %')).toBeTruthy();
        expect(screen.getByText('18,5° · 58 %')).toBeTruthy();
        expect(screen.getByText('Dehors')).toBeTruthy();
    });

    it('enregistre la pièce, dessine le widget et valide, puis le handler la retrouve', async () => {
        const { renderWidget, setResult } = await monter();
        await act(async () => { fireEvent.press(screen.getByText('Chambre Est')); });
        expect(AsyncStorage.__store.get(cle(12))).toBe('chambre-est');
        expect(props(renderWidget)).toMatchObject({ roomName: 'Chambre Est', temperature: 18.5, humidity: 58 });
        expect(setResult).toHaveBeenCalledWith('ok');
        expect(props(await lancer('WIDGET_UPDATE')).roomName).toBe('Chambre Est');
    });

    it('ne valide pas si l’enregistrement échoue', async () => {
        const { setResult } = await monter();
        AsyncStorage.setItem.mockRejectedValueOnce(new Error('plein'));
        await act(async () => { fireEvent.press(screen.getByText('Salon')); });
        expect(setResult).not.toHaveBeenCalled();
    });

    it('reste affichable sans serveur', async () => {
        global.fetch = jest.fn(async () => reponseHttp({}, 500));
        await monter();
        expect(screen.getByText('Choisir une pièce pour ce widget')).toBeTruthy();
        expect(screen.queryByText('Salon')).toBeNull();
    });

    it('affiche une pièce sans humidité', async () => {
        fauxServeur(() => reponse([capteur({ historiqueHumidite: [], moyenneHumidite: undefined })]));
        await monter();
        expect(screen.getByText('22,9° · – %')).toBeTruthy();
    });

    it('propose de réessayer quand le serveur ne répond pas', async () => {
        global.fetch = jest.fn(async () => reponseHttp({}, 500));
        await monter();
        fauxServeur();
        await act(async () => { fireEvent.press(screen.getByText('Réessayer')); });
        expect(screen.getByText('Salon')).toBeTruthy();
    });
});
