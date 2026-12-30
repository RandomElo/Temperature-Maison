// Fuseau fixe : les tests portent sur des heures et des jours locaux.
process.env.TZ = 'Europe/Paris';

const android = require('jest-expo/android/jest-preset');

module.exports = {
    preset: 'jest-expo/android',
    // Le préréglage Android n'indique aucun préréglage Babel et le projet n'a pas de babel.config.js.
    transform: {
        ...android.transform,
        '\\.[jt]sx?$': ['babel-jest', {
            presets: ['babel-preset-expo'],
            caller: { name: 'metro', bundler: 'metro', platform: 'android' },
        }],
    },
    testTimeout: 30000,
    setupFiles: ['./node_modules/react-native-gesture-handler/jestSetup.js', './test/setup.js'],
    testMatch: ['<rootDir>/__tests__/**/*.test.js'],
};
