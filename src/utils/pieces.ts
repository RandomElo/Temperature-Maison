import type { Exterior, Room } from '../types';

/** Identifiant tiré du nom, indépendant de l'ordre des capteurs. */
export const idDepuisNom = (nom: string) => nom.toLowerCase().replace(/\s+/g, '-');

/**
 * Retrouve la pièce d'un identifiant enregistré, y compris à l'ancien format
 * « nom-position » (salon-0) des widgets posés avant.
 */
export function trouverPiece(rooms: Room[], id: string): Room | undefined {
    return rooms.find((r) => r.id === id) ?? rooms.find((r) => r.id === id.replace(/-\d+$/, ''));
}

/** Les pièces, puis « Dehors » s'il y a des mesures extérieures. */
export const avecDehors = (rooms: Room[], exterior: Exterior | null): Room[] => (exterior
    ? [...rooms, { id: 'exterieur', name: 'Dehors', current: exterior.current, history: exterior.history, pressure: null }]
    : rooms);
