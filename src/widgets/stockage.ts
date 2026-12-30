/** Clés AsyncStorage des widgets posés sur l'écran d'accueil. */
export const cleRoom = (widgetId: number) => `widget:${widgetId}:roomId`;
/** Dernières mesures dessinées, réaffichées quand le serveur est injoignable. */
export const cleCache = (widgetId: number) => `widget:${widgetId}:cache`;
