import React from 'react';
import { render, screen, renderHook, act } from '@testing-library/react-native';
import { Path, Text as SvgText } from 'react-native-svg';
import DayChart from '../src/components/DayChart';
import WeekChart from '../src/components/WeekChart';
import Skeleton from '../src/components/Skeleton';
import useScrub from '../src/hooks/useScrub';

const colors = { line: '#111', muted: '#222', ink: '#333', surface: '#fff', surface2: '#eee' };
const point = (h, temperature) => ({ timestamp: new Date(2026, 5, 10, h).toISOString(), temperature, humidity: null });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const toucher = async (x) => {
    const zone = screen.UNSAFE_root.findAll((n) => n.props.gesture)[0];
    const tap = zone.props.gesture.toGestureArray().at(-1);
    await act(async () => tap.handlers.onEnd({ x }));
};

describe('useScrub', () => {
    it('retient l’index touché puis l’efface après 3 s', () => {
        const { result } = renderHook(() => useScrub((x) => x * 2));
        const tap = () => result.current[1].toGestureArray().at(-1);
        expect(result.current[0]).toBeNull();
        act(() => tap().handlers.onEnd({ x: 4 }));
        expect(result.current[0]).toBe(8);
        act(() => jest.advanceTimersByTime(2999));
        expect(result.current[0]).toBe(8);
        act(() => jest.advanceTimersByTime(1));
        expect(result.current[0]).toBeNull();
    });
});

it('useScrub garde les mêmes gestes pendant le glissement', () => {
    const { result } = renderHook(() => useScrub((x) => x));
    const geste = result.current[1];
    act(() => geste.toGestureArray().at(-1).handlers.onEnd({ x: 4 }));
    expect(result.current[1]).toBe(geste);
});

describe('DayChart', () => {
    const rendre = (history) => render(
        <DayChart history={history} field="temperature" unit="°C" color="#f00" width={340} colors={colors} />,
    );

    it('affiche « Aucune donnée » sans valeur', () => {
        rendre([point(1, null)]);
        expect(screen.getByText('Aucune donnée')).toBeTruthy();
    });

    it('montre la valeur et l’heure du point le plus proche du doigt', async () => {
        rendre([point(0, 18), point(12, 21.5), point(23, 19)]);
        expect(screen.queryByText('21,5 °C')).toBeNull();
        await toucher(183);
        expect(screen.getByText('21,5 °C')).toBeTruthy();
        expect(screen.getByText('12 h 00')).toBeTruthy();
    });

    it('supporte un seul point et une série plate', () => {
        rendre([point(3, 20)]);
        expect(screen.queryByText('Aucune donnée')).toBeNull();
    });
});

describe('WeekChart', () => {
    const series = [4, 5, 6, 7, 8, 9, 10].map((j) => ({
        date: new Date(2026, 5, j),
        values: Array.from({ length: 24 }, (_, h) => (h === 0 && j !== 4 ? 10 + j / 10 : null)),
    }));

    it('affiche « Aucune donnée » sans série', () => {
        render(<WeekChart series={[]} width={340} colors={colors} />);
        expect(screen.getByText('Aucune donnée')).toBeTruthy();
    });

    it('affiche les valeurs de l’heure touchée, « – » pour un jour sans mesure', async () => {
        render(<WeekChart series={series} width={340} colors={colors} />);
        expect(screen.queryByText('11,0°')).toBeNull();
        await toucher(0);
        expect(screen.getByText('0 h')).toBeTruthy();
        expect(screen.getByText('11,0°')).toBeTruthy();
        expect(screen.getByText('–')).toBeTruthy();
    });

    it('borne l’heure entre 0 et 23', async () => {
        render(<WeekChart series={series} width={340} colors={colors} />);
        await toucher(9999);
        expect(screen.getByText('23 h')).toBeTruthy();
    });
});

it('Skeleton annonce le chargement', () => {
    render(<Skeleton colors={colors} />);
    expect(screen.getByLabelText('Chargement')).toBeTruthy();
});

const libelles = () => screen.UNSAFE_getAllByType(SvgText).map((t) => t.props.children);
const sansNaN = () => screen.UNSAFE_root.findAll(() => true)
    .forEach((n) => ['d', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'style'].forEach((k) => {
        if (n.props[k] !== undefined) expect(JSON.stringify(n.props[k], (_, v) => (Number.isNaN(v) ? 'NaN' : v))).not.toMatch(/NaN|Infinity/);
    }));

describe('axes et géométrie', () => {
    const jourDe = (history, unit = '°C') => render(
        <DayChart history={history} field="temperature" unit={unit} color="#f00" width={340} colors={colors} />,
    );
    const semaine = (values) => render(
        <WeekChart series={[{ date: new Date(2026, 5, 10), values }]} width={340} colors={colors} />,
    );

    it('DayChart : graduations du minimum au maximum et heures', () => {
        jourDe([point(0, 18), point(12, 21.5), point(23, 19)]);
        expect(libelles()).toEqual(['18,0°', '19,2°', '20,3°', '21,5°', '0 h', '6 h', '12 h', '18 h', '24 h']);
    });

    it('DayChart : suffixe % pour l’humidité', () => {
        jourDe([point(0, 40), point(12, 70)], '%');
        expect(libelles().slice(0, 4)).toEqual(['40,0%', '50,0%', '60,0%', '70,0%']);
    });

    it.each([
        ['un seul point', [point(3, 20)]],
        ['une série plate', [point(1, 20), point(2, 20), point(3, 20)]],
    ])('DayChart : %s sans NaN', async (_, history) => {
        jourDe(history);
        expect(libelles().slice(0, 4)).toEqual(Array(4).fill('20,0°'));
        expect(screen.UNSAFE_getAllByType(Path)).toHaveLength(2);
        sansNaN();
        await toucher(100);
        expect(screen.getByText('20,0 °C')).toBeTruthy();
        sansNaN();
    });

    it('WeekChart : graduations autour du minimum et du maximum', () => {
        semaine(Array.from({ length: 24 }, (_, h) => (h === 0 ? 18 : h === 1 ? 23 : null)));
        expect(libelles()).toEqual(['17°', '19,3°', '21,7°', '24°', '0 h', '6 h', '12 h', '18 h', '23 h']);
    });

    it('WeekChart : un seul point sans NaN', () => {
        semaine(Array.from({ length: 24 }, (_, h) => (h === 5 ? 20 : null)));
        sansNaN();
    });
});

describe('glissement du doigt', () => {
    const pan = () => screen.UNSAFE_root.findAll((n) => n.props.gesture)[0].props.gesture.toGestureArray()[0];
    const rendre = () => render(
        <DayChart history={[point(0, 18), point(12, 21.5), point(23, 19)]} field="temperature" unit="°C" color="#f00" width={340} colors={colors} />,
    );

    it('est horizontal : le défilement vertical reste à la page', () => {
        rendre();
        expect(pan().config).toMatchObject({ activeOffsetXStart: -8, activeOffsetXEnd: 8, failOffsetYStart: -12, failOffsetYEnd: 12 });
    });

    it('suit le doigt et efface l’info-bulle 3 s après le dernier mouvement', async () => {
        rendre();
        await act(async () => pan().handlers.onStart({ x: 40 }));
        expect(screen.getByText('18,0 °C')).toBeTruthy();
        act(() => jest.advanceTimersByTime(2000));
        await act(async () => pan().handlers.onUpdate({ x: 183 }));
        expect(screen.getByText('21,5 °C')).toBeTruthy();
        act(() => jest.advanceTimersByTime(2999));
        expect(screen.getByText('21,5 °C')).toBeTruthy();
        act(() => jest.advanceTimersByTime(1));
        expect(screen.queryByText('21,5 °C')).toBeNull();
    });
});
