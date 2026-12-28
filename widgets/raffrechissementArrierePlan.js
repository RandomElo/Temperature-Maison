// backgroundRefresh.ts
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { requestWidgetUpdate } from 'react-native-android-widget';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { widgetTaskHandler } from './tachePieceWidget.js';

const TASK_NAME = 'room-widget-refresh';

TaskManager.defineTask(TASK_NAME, async () => {
    // Récupère tous les widgetId actifs (à toi de les tracker dans AsyncStorage
    // lors de WIDGET_ADDED / WIDGET_DELETED, ou utilise getWidgetInfo() de la lib)
    const keys = await AsyncStorage.getAllKeys();
    const widgetIds = keys
        .filter((k) => k.startsWith('widget:') && k.endsWith(':roomId'))
        .map((k) => Number(k.split(':')[1]));

    for (const widgetId of widgetIds) {
        await requestWidgetUpdate({
            widgetName: 'PieceWidget',
            widgetId,
            renderWidget: () => null, // le handler ci-dessous s'occupe du vrai rendu
        });
    }

    return BackgroundTask.BackgroundTaskResult.Success;
});

export async function registerBackgroundRefresh() {
    await BackgroundTask.registerTaskAsync(TASK_NAME, {
        minimumInterval: 15, // en minutes, le mini réaliste sur Android en veille
    });
}