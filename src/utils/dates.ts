export function startOfDay(d: Date) {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
}
export function isSameDay(a: Date, b: Date) {
    return a.toDateString() === b.toDateString();
}

export function formatDateLabel(d: Date) {
    const today = startOfDay(new Date());
    if (isSameDay(d, today)) return "Aujourd'hui";
    const hier = new Date(today);
    hier.setDate(hier.getDate() - 1);
    if (isSameDay(d, hier)) return 'Hier';
    return d.toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}
export function fmtTime(d: Date) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
