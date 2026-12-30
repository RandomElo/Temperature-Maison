import AsyncStorage from '@react-native-async-storage/async-storage';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { registerBackgroundRefresh } from '../src/widgets/rafraichissementArrierePlan';

// ATTENTION : ces tests ne prouvent PAS que le widget se rafraîchit en arrière-plan.
// Le fichier testé est du code mort (M3) : jamais importé par l'application, et
// expo-task-manager / expo-background-task ne sont pas installés (mocks virtuels).
// Ils figent seulement sa logique, pour le moment où il sera branché (BF4).
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }), { virtual: true });
jest.mock('expo-background-task', () => ({
    registerTaskAsync: jest.fn(async () => {}),
    BackgroundTaskResult: { Success: 'success', Failed: 'failed' },
}), { virtual: true });

const [nom, tache] = TaskManager.defineTask.mock.calls[0];

beforeEach(() => {
    requestWidgetUpdate.mockClear();
    AsyncStorage.__store.clear();
});

describe('logique isolée de la tâche non branchée', () => {
    it('définit la tâche et l’enregistre sous le même nom, toutes les 15 min', async () => {
        await registerBackgroundRefresh();
        expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(nom, { minimumInterval: 15 });
    });

    it('demande la mise à jour de chaque widget configuré, et d’eux seuls', async () => {
        await AsyncStorage.setItem('widget:3:roomId', 'salon-0');
        await AsyncStorage.setItem('widget:8:roomId', 'chambre-est-1');
        await AsyncStorage.setItem('autre:9:roomId', 'x');
        await AsyncStorage.setItem('widget:10:theme', 'dark');
        expect(await tache()).toBe('success');
        expect(requestWidgetUpdate.mock.calls.map(([a]) => [a.widgetName, a.widgetId])).toEqual([['PieceWidget', 3], ['PieceWidget', 8]]);
    });

    it('réussit sans widget', async () => {
        expect(await tache()).toBe('success');
        expect(requestWidgetUpdate).not.toHaveBeenCalled();
    });
});

test.todo('la tâche dessine le widget avec les mesures (M3 : renderWidget renvoie null)');
test.todo('la tâche est importée et enregistrée au démarrage (M3 : jamais branchée dans index.ts)');
