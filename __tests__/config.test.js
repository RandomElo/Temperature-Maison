
jest.mock('expo', () => ({ registerRootComponent: jest.fn() }));

it('index.ts enregistre l’application, le handler et l’écran de configuration', () => {
    require('../index');
    const { registerRootComponent } = require('expo');
    const App = require('../App').default;
    const { widgetTaskHandler } = require('../src/widgets/tachePieceWidget');
    const lib = require('react-native-android-widget');
    expect(registerRootComponent).toHaveBeenCalledWith(App);
    expect(lib.registerWidgetTaskHandler.mock.calls).toEqual([[widgetTaskHandler]]);
    const [tache] = require('expo-background-task').registerTaskAsync.mock.calls[0];
    expect(require('expo-task-manager').defineTask.mock.calls[0][0]).toBe(tache);
    expect(lib.registerWidgetConfigurationScreen).toHaveBeenCalledWith(require('../src/widgets/PieceWidgetConfig').WidgetConfigScreen);
});

describe('configuration de l’application', () => {
    const config = require('../app.config.js')();
    const base = require('../app.json').expo;

    it('garde le paquet Android et le widget PieceWidget', () => {
        expect(config.android.package).toBe('fr.eloi.bienfaisance');
        const [, { widgets }] = config.plugins.find((p) => p[0] === 'react-native-android-widget');
        expect(widgets.map((w) => w.name)).toEqual(['PieceWidget']);
    });

    it('n’autorise le HTTP en clair que vers le domaine home', () => {
        expect(config.plugins).toContain('./plugins/securite-reseau');
        expect(JSON.stringify(config.plugins)).not.toContain('usesCleartextTraffic');
        const { RELEASE } = require('../plugins/securite-reseau');
        expect(RELEASE).toContain('<base-config cleartextTrafficPermitted="false" />');
        expect(RELEASE.match(/<domain [^>]*>[^<]*<\/domain>/g)).toEqual(['<domain includeSubdomains="true">home</domain>']);
    });

    it('désactive la sauvegarde Android des données', () => {
        expect(config.android.allowBackup).toBe(false);
    });

    it('garde les réglages du widget', () => {
        const [, { widgets }] = config.plugins.find((p) => p[0] === 'react-native-android-widget');
        expect(widgets[0]).toMatchObject({
            minWidth: '90dp',
            minHeight: '90dp',
            targetCellWidth: 2,
            targetCellHeight: 2,
            updatePeriodMillis: 1800000,
            widgetFeatures: 'reconfigurable',
            previewImage: './assets/widget-apercu.png',
            resizeMode: 'horizontal|vertical',
        });
    });

    it('calcule la version MAJEUR.MINEUR.commits et le versionCode en minutes depuis 2026', () => {
        jest.useFakeTimers().setSystemTime(Date.UTC(2026, 0, 2, 0, 0, 59));
        const commits = Number(require('child_process').execSync('git rev-list --count HEAD').toString().trim()) + 27;
        const [majeur, mineur] = base.version.split('.');
        const c = require('../app.config.js')();
        expect(c.version).toBe(`${majeur}.${mineur}.${commits}`);
        expect(c.android.versionCode).toBe(1440);
        jest.useRealTimers();
    });

    it('met 0 commit quand git est indisponible', () => {
        jest.isolateModules(() => {
            jest.doMock('child_process', () => ({ execSync: () => { throw new Error('pas de git'); } }));
            expect(require('../app.config.js')().version).toMatch(/\.0$/);
            jest.dontMock('child_process');
        });
    });
});
