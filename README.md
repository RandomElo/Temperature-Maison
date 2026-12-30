# Température Maison

Application Android qui affiche la température, l'humidité et la pression de chaque pièce de la maison, ainsi que la météo extérieure. Elle lit les mesures d'une API locale alimentée par des capteurs.

## Fonctionnalités

- Une pièce à la fois : cadran de température, humidité et pression, barre du bas pour changer de pièce ou voir dehors.
- Historique d'une journée, au choix : navigation jour par jour ou sélecteur de date.
- Graphiques de température et d'humidité. Un appui sur le graphique affiche la valeur et l'heure du point le plus proche.
- Comparaison des 7 derniers jours : une courbe par jour sur le même graphique, un point par heure.
- Widget Android « Température pièce » : température, courbe du jour, minimum, maximum et humidité d'une pièce ou de l'extérieur, actualisé en arrière-plan. Sans serveur, il garde les dernières mesures.
- Thème clair ou sombre selon le système, actualisation toutes les 5 minutes tant que l'application est à l'écran.

## Technologies

Expo (React Native) en TypeScript, react-native-svg pour les graphiques, react-native-gesture-handler pour le glissement, react-native-android-widget pour le widget.

## Installation

```bash
npm install
npx expo start
```

L'API des capteurs est jointe à `http://maison.home/api`. Pour une autre adresse, copier `.env.example` en `.env` et changer `EXPO_PUBLIC_API_URL`. Le trafic HTTP en clair n'est autorisé que vers les noms en `.home`.

## Vérifier

```bash
npm test
npm run typecheck
```

## Mesures de l'API

Une journée pèse 141 Ko et arrive en 1 s environ (parfois 4 s), 8,5 Ko une fois compressée. Le widget n'a pas de point d'accès dédié à la dernière valeur, sa courbe a besoin de l'historique. À faire côté serveur : activer la compression gzip.

## Construire l'APK

```bash
npx expo prebuild --platform android --clean
cd android
ANDROID_HOME=~/Android/Sdk bash ./gradlew assembleRelease
```

L'APK est produit dans `android/app/build/outputs/apk/release/app-release.apk`.

## Structure

- `src/screens/` : écran principal.
- `src/components/` : cadran, barre des pièces, choix de la date, graphiques.
- `src/hooks/` : chargement des mesures et de la semaine.
- `src/services/api.ts` : accès à l'API des capteurs.
- `src/widgets/` : widget Android, écran de choix de la pièce et tâche d'actualisation.
- `plugins/` : réglage réseau Android.
