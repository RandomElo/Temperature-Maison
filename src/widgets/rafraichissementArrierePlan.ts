// Actualisation du widget quand l'application est fermée.
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { actualiserWidgets } from './rendu';

const TASK_NAME = 'room-widget-refresh';

TaskManager.defineTask(TASK_NAME, async () => {
    try {
        await actualiserWidgets();
        return BackgroundTask.BackgroundTaskResult.Success;
    } catch (e) {
        console.warn('Widget : actualisation en arrière-plan échouée', e);
        return BackgroundTask.BackgroundTaskResult.Failed;
    }
});

export async function registerBackgroundRefresh() {
    await BackgroundTask.registerTaskAsync(TASK_NAME, {
        minimumInterval: 15, // en minutes, le minimum accepté par Android
    });
}
