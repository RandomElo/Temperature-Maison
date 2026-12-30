// Adresse de l'API des capteurs : le nom .home est résolu à la maison comme à l'extérieur (Tailscale).
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://maison.home/api';
