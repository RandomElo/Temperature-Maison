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
const props = (renderWidget) => renderWidget.mock.calls[0][0].props;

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
        expect(rendu.mock.calls[0][0].type).toBe(PieceWidget);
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

    it('affiche nom en majuscules, température, humidité arrondie et heure', () => {
        expect(textes({ roomName: 'Salon', temperature: 22.94, humidity: 43.6, lastUpdate: new Date(2026, 5, 10, 7, 5) }))
            .toEqual(['SALON', '↻', '22.9', '°C', '44% humidité', 'MàJ 07:05']);
    });

    it('affiche des tirets sans mesure, mais garde un 0', () => {
        expect(textes({ roomName: 'x', temperature: null, humidity: null })).toEqual(expect.arrayContaining(['--', 'humidité --']));
        expect(textes({ roomName: 'x', temperature: 0, humidity: 0 })).toEqual(expect.arrayContaining(['0.0', '0% humidité']));
    });

    it('expose les actions OPEN_APP et REFRESH', () => {
        const actions = arbre({ roomName: 'x', temperature: 1, humidity: 1 }).map((n) => n.props.clickAction).filter(Boolean);
        expect(actions).toEqual(['OPEN_APP', 'REFRESH']);
    });

    it.each([
        ['light', ['#FFFFFF', '#D9E0DD'], ['#5B6B65', '#16201D', '#C24E22', '#C24E22', '#1E7A8C', '#5B6B65']],
        ['dark', ['#161F1C', '#28332F'], ['#8CA098', '#E7EDE9', '#F0824A', '#F0824A', '#54C6DA', '#8CA098']],
    ])('palette %s figée, fonds et textes', (theme, fonds, encres) => {
        const styles = arbre({ roomName: 'x', temperature: 1, humidity: 1, theme }).map((n) => [n.type, n.props.style]);
        expect(styles.map(([, s]) => s.backgroundColor).filter(Boolean)).toEqual(fonds);
        expect(styles.filter(([t]) => t === 'TextWidget').map(([, s]) => s.color)).toEqual(encres);
    });

    test.todo('le widget suit le thème sombre du téléphone (ni le handler ni l’écran de configuration ne passent theme)');

    it('change de couleurs en thème sombre', () => {
        const fond = (theme) => PieceWidget({ roomName: 'x', temperature: 1, humidity: 1, theme }).props.style.backgroundColor;
        expect(fond('dark')).not.toBe(fond('light'));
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

    it('liste les pièces avec leurs valeurs, sans « Dehors »', async () => {
        await monter();
        expect(screen.getByText('Salon')).toBeTruthy();
        expect(screen.getByText('Chambre Est')).toBeTruthy();
        expect(screen.getByText('22.9°C · 43%')).toBeTruthy();
        expect(screen.getByText('18.5°C · 58%')).toBeTruthy();
        expect(screen.queryByText('Dehors')).toBeNull();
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
        // Comportement actuel : une humidité absente s'affiche « 0% ».
        expect(screen.getByText('22.9°C · 0%')).toBeTruthy();
    });

    test.todo('une humidité absente s’affiche « – » et non « 0% »');
});
