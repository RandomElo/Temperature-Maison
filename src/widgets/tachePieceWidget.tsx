// Dessine le widget à la demande d'Android (pose, mise à jour, redimensionnement, clic).
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { dessiner, lireCache, mesuresWidget } from './rendu';
import { cleCache, cleRoom } from './stockage';

async function afficher({ widgetInfo, renderWidget }: WidgetTaskHandlerProps) {
    renderWidget(dessiner(await mesuresWidget(widgetInfo.widgetId), widgetInfo));
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
    const { widgetId } = props.widgetInfo;

    switch (props.widgetAction) {
        case 'WIDGET_ADDED':
        case 'WIDGET_UPDATE':
        case 'WIDGET_RESIZED':
            await afficher(props);
            break;

        case 'WIDGET_DELETED':
            await AsyncStorage.removeItem(cleRoom(widgetId));
            await AsyncStorage.removeItem(cleCache(widgetId));
            break;

        case 'WIDGET_CLICK':
            if (props.clickAction === 'REFRESH') {
                // Retour immédiat au toucher, avant la réponse du serveur
                const cache = await lireCache(widgetId);
                if (cache) props.renderWidget(dessiner({ ...cache, enCours: true }, props.widgetInfo));
                await afficher(props);
            }
            break;
    }
}
