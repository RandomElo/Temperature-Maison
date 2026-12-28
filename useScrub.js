import { useEffect, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';

// Appui ou glissement horizontal sur un graphique ; le défilement vertical reste à la page.
export default function useScrub(toIndex) {
    const [index, setIndex] = useState(null);

    useEffect(() => {
        if (index == null) return;
        const timer = setTimeout(() => setIndex(null), 3000);
        return () => clearTimeout(timer);
    }, [index]);

    const pick = (e) => setIndex(toIndex(e.x));
    const pan = Gesture.Pan().runOnJS(true).activeOffsetX([-8, 8]).failOffsetY([-12, 12]).onStart(pick).onUpdate(pick);
    const tap = Gesture.Tap().runOnJS(true).onEnd(pick);

    return [index, Gesture.Race(pan, tap)];
}
