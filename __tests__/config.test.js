
jest.mock('expo', () => ({ registerRootComponent: jest.fn() }));

it('index.ts enregistre l’application, le handler et l’écran de configuration', () => {
    require('../index.ts');
    const { registerRootComponent } = require('expo');
    const App = require('../App.js').default;
    const { widgetTaskHandler } = require('../widgets/tachePieceWidget.js');
    const lib = require('react-native-android-widget');
    expect(registerRootComponent).toHaveBeenCalledWith(App);
    expect(lib.registerWidgetTaskHandler).toHaveBeenLastCalledWith(widgetTaskHandler);
    expect(lib.registerWidgetConfigurationScreen).toHaveBeenCalledWith(require('../widgets/PieceWidgetConfig.js').WidgetConfigScreen);
});

describe('configuration de l’application', () => {
    const config = require('../app.config.js')();
    const base = require('../app.json').expo;

    it('garde le paquet Android et le widget PieceWidget', () => {
        expect(config.android.package).toBe('fr.eloi.bienfaisance');
        const [, { widgets }] = config.plugins.find((p) => p[0] === 'react-native-android-widget');
        expect(widgets.map((w) => w.name)).toEqual(['PieceWidget']);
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
        });
    });

    it('calcule la version MAJEUR.MINEUR.commits et le versionCode en minutes depuis 2026', () => {
        jest.useFakeTimers().setSystemTime(Date.UTC(2026, 0, 2, 0, 0, 59));
        const commits = require('child_process').execSync('git rev-list --count HEAD').toString().trim();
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

test.todo('registerWidgetTaskHandler n’est appelé qu’une fois (App.js et index.ts l’appellent tous les deux)');
