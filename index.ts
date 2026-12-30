import { registerRootComponent } from "expo";
import { registerWidgetTaskHandler, registerWidgetConfigurationScreen } from "react-native-android-widget";

import App from "./App";
import { widgetTaskHandler } from "./src/widgets/tachePieceWidget";
import { WidgetConfigScreen } from "./src/widgets/PieceWidgetConfig";

registerRootComponent(App);
registerWidgetTaskHandler(widgetTaskHandler);
registerWidgetConfigurationScreen(WidgetConfigScreen);
