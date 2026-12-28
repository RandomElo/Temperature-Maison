import { registerRootComponent } from "expo";
import { registerWidgetTaskHandler, registerWidgetConfigurationScreen } from "react-native-android-widget";

import App from "./App.js";
import { widgetTaskHandler } from "./widgets/tachePieceWidget.js";
import { WidgetConfigScreen } from "./widgets/PieceWidgetConfig.js";

registerRootComponent(App);
registerWidgetTaskHandler(widgetTaskHandler);
registerWidgetConfigurationScreen(WidgetConfigScreen);
