// Version automatique : MAJEUR.MINEUR de app.json + nombre de commits git,
// versionCode = minutes écoulées depuis 2026-01-01 UTC.
const { execSync } = require('child_process');
const base = require('./app.json');

function commits() {
    try {
        // Décalage : commits regroupés avant le push du 2026-12-30 (jamais de version en arrière).
        return String(Number(execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()) + 27);
    } catch {
        return '0';
    }
}

module.exports = () => {
    const expo = base.expo;
    const [majeur, mineur] = String(expo.version).split('.');
    const minutes = Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000);
    return {
        ...expo,
        version: `${majeur}.${mineur}.${commits()}`,
        android: { ...expo.android, versionCode: minutes },
    };
};
