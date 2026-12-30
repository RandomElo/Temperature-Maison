import { useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';

// Appui ou glissement horizontal sur un graphique ; le défilement vertical reste à la page.
export default function useScrub(toIndex: (x: number) => number) {
    const [index, setIndex] = useState<number | null>(null);

    useEffect(() => {
        if (index == null) return undefined;
        const timer = setTimeout(() => setIndex(null), 3000);
        return () => clearTimeout(timer);
    }, [index]);

    // Les gestes sont créés une fois ; ils lisent le dernier calcul d'index
    const calcul = useRef(toIndex);
    useEffect(() => {
        calcul.current = toIndex;
    });
    const geste = useMemo(() => {
        const pick = (e: { x: number }) => setIndex(calcul.current(e.x));
        const pan = Gesture.Pan().runOnJS(true).activeOffsetX([-8, 8]).failOffsetY([-12, 12]).onStart(pick).onUpdate(pick);
        const tap = Gesture.Tap().runOnJS(true).onEnd(pick);
        return Gesture.Race(pan, tap);
    }, []);

    return [index, geste] as const;
}
