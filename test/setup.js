jest.mock('@react-native-async-storage/async-storage', () => {
    const store = new Map();
    return {
        __esModule: true,
        default: {
            __store: store,
            getItem: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
            setItem: jest.fn(async (k, v) => { store.set(k, v); }),
            removeItem: jest.fn(async (k) => { store.delete(k); }),
            getAllKeys: jest.fn(async () => [...store.keys()]),
        },
    };
});

jest.mock('react-native-android-widget', () => ({
    FlexWidget: 'FlexWidget',
    SvgWidget: 'SvgWidget',
    TextWidget: 'TextWidget',
    registerWidgetTaskHandler: jest.fn(),
    registerWidgetConfigurationScreen: jest.fn(),
    requestWidgetUpdate: jest.fn(async () => {}),
}));

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('@react-native-community/datetimepicker', () => {
    const React = require('react');
    return { __esModule: true, default: (props) => React.createElement('DateTimePicker', props) };
});

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));

jest.mock('expo-background-task', () => ({
    registerTaskAsync: jest.fn(async () => {}),
    BackgroundTaskResult: { Success: 'success', Failed: 'failed' },
}));
