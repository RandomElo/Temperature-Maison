import AsyncStorage from '@react-native-async-storage/async-storage';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { fauxServeur, reponseHttp } from '../test/fixtures';
import { registerBackgroundRefresh } from '../src/widgets/rafraichissementArrierePlan';

const [nom, tache] = TaskManager.defineTask.mock.calls[0];

// Comme la bibliothèque : un appel par widget posé, sans attendre les rendus.
const poser = (...ids) => {
    const rendus = [];
    requestWidgetUpdate.mockImplementation(async ({ renderWidget }) => {
        ids.forEach(async (widgetId) => rendus.push(await renderWidget({ widgetId, widgetName: 'PieceWidget', width: 160, height: 180 })));
    });
    return rendus;
};

beforeEach(() => {
    jest.clearAllMocks();
    AsyncStorage.__store.clear();
    fauxServeur();
});

describe('actualisation en arrière-plan', () => {
    it('définit la tâche et l’enregistre sous le même nom, toutes les 15 min', async () => {
        await registerBackgroundRefresh();
        expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(nom, { minimumInterval: 15 });
    });

    it('dessine chaque widget avec ses mesures, en une seule requête', async () => {
        await AsyncStorage.setItem('widget:3:roomId', 'salon');
        await AsyncStorage.setItem('widget:8:roomId', 'chambre-est');
        const rendus = poser(3, 8);
        expect(await tache()).toBe('success');
        expect(requestWidgetUpdate.mock.calls[0][0].widgetName).toBe('PieceWidget');
        expect(rendus.map((r) => [r.light.props.roomName, r.light.props.temperature, r.dark.props.theme]))
            .toEqual([['Salon', 22.9, 'dark'], ['Chambre Est', 18.5, 'dark']]);
        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('garde les dernières mesures quand le serveur ne répond plus', async () => {
        await AsyncStorage.setItem('widget:3:roomId', 'salon');
        poser(3);
        await tache();
        global.fetch = jest.fn(async () => reponseHttp({}, 500));
        const rendus = poser(3);
        await tache();
        expect(rendus[0].light.props).toMatchObject({ roomName: 'Salon', temperature: 22.9, horsLigne: true });
    });

    it('réussit sans widget', async () => {
        expect(await tache()).toBe('success');
        expect(global.fetch).not.toHaveBeenCalled();
    });
});
