import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widgets/tachePieceWidget';

registerWidgetTaskHandler(widgetTaskHandler);

export { default } from './src/screens/HomeScreen';
