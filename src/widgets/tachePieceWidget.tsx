// widget-task-handler.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { PieceWidget } from './PieceWidget';
import { fetchData } from '../services/api';
import { cleRoom } from './stockage';
import { trouverPiece } from '../utils/pieces';

async function renderForRoom(props: WidgetTaskHandlerProps, widgetId: number) {
    const roomId = await AsyncStorage.getItem(cleRoom(widgetId));

    if (!roomId) {
        props.renderWidget(
            <PieceWidget roomName="À configurer" temperature={null} humidity={null} />
        );
        return;
    }

    try {
        const { rooms } = await fetchData(new Date());
        const room = trouverPiece(rooms, roomId);

        if (!room) {
            props.renderWidget(
                <PieceWidget roomName="Pièce introuvable" temperature={null} humidity={null} />
            );
            return;
        }

        // Ancien identifiant converti une fois pour toutes
        if (room.id !== roomId) await AsyncStorage.setItem(cleRoom(widgetId), room.id);

        props.renderWidget(
            <PieceWidget
                roomName={room.name}
                temperature={room.current.temperature}
                humidity={room.current.humidity}
                lastUpdate={new Date()}
            />
        );
    } catch (e) {
        props.renderWidget(
            <PieceWidget roomName="Erreur réseau" temperature={null} humidity={null} />
        );
    }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
    const widgetInfo = props.widgetInfo;
    const widgetId = widgetInfo.widgetId;

    switch (props.widgetAction) {
        case 'WIDGET_ADDED':
        case 'WIDGET_UPDATE':
        case 'WIDGET_RESIZED': {
            await renderForRoom(props, widgetId);
            break;
        }

        case 'WIDGET_DELETED': {
            await AsyncStorage.removeItem(cleRoom(widgetId));
            break;
        }

        case 'WIDGET_CLICK': {
            if (props.clickAction === 'REFRESH') {
                await renderForRoom(props, widgetId);
            }
            break;
        }
    }
}