import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { formatDateLabel, isSameDay, startOfDay } from '../utils/dates';
import type { Colors } from '../types';

type Props = { date: Date; onChange: (date: Date) => void; colors: Colors };

export default function DateNav({ date: selectedDate, onChange, colors }: Props) {
    const [showPicker, setShowPicker] = useState(false);
    const isToday = isSameDay(selectedDate, startOfDay(new Date()));
    const arrow = [styles.navArrow, { backgroundColor: colors.surface2, borderColor: colors.line }];

    const goPrevDay = () => {
        const d = new Date(selectedDate);
        d.setDate(d.getDate() - 1);
        onChange(startOfDay(d));
    };
    const goNextDay = () => {
        const today = startOfDay(new Date());
        const d = new Date(selectedDate);
        d.setDate(d.getDate() + 1);
        if (d > today) return;
        onChange(startOfDay(d));
    };
    const onPickDate = (event: unknown, date?: Date) => {
        setShowPicker(Platform.OS === 'ios'); // iOS garde le picker inline visible via modal géré par le composant
        if (date) {
            const today = startOfDay(new Date());
            const d = startOfDay(date);
            onChange(d > today ? today : d);
        }
    };

    return (
        <>
            <View style={[styles.dateNav, { backgroundColor: colors.surface }]}>
                <TouchableOpacity onPress={goPrevDay} accessibilityLabel="Jour précédent" style={arrow}>
                    <Text style={{ color: colors.ink, fontSize: 18 }}>‹</Text>
                </TouchableOpacity>

                <TouchableOpacity style={{ flex: 1, alignItems: 'center' }} onPress={() => setShowPicker(true)}>
                    <Text style={[styles.dateLabel, { color: colors.ink }]}>{formatDateLabel(selectedDate)}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={goNextDay}
                    disabled={isToday}
                    accessibilityLabel="Jour suivant"
                    style={[...arrow, { opacity: isToday ? 0.3 : 1 }]}
                >
                    <Text style={{ color: colors.ink, fontSize: 18 }}>›</Text>
                </TouchableOpacity>
            </View>

            {showPicker && (
                <DateTimePicker
                    value={selectedDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'inline' : 'default'}
                    maximumDate={new Date()}
                    onChange={onPickDate}
                />
            )}
        </>
    );
}

const styles = StyleSheet.create({
    dateNav: { marginBottom: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 8, elevation: 1 },
    navArrow: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    dateLabel: { fontWeight: '600', fontSize: 14 },
});
