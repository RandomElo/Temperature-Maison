"use no memo";

import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { ColorProp } from 'react-native-android-widget/lib/typescript/widgets/utils/style.props';
import { STALE_AFTER_MS } from '../constantes';
import { PALETTES } from '../theme/palettes';
import { bornes, fr } from '../utils/weather';

export type PieceWidgetProps = {
    roomName: string;
    temperature: number | null;
    humidity: number | null;
    /** Heure de la mesure affichée. */
    lastUpdate?: Date;
    /** Températures du jour, pour la courbe et le minimum/maximum. */
    courbe?: number[];
    horsLigne?: boolean;
    enCours?: boolean;
    /** Remplace les mesures : widget à configurer, pièce absente, serveur injoignable. */
    message?: string;
    theme?: 'light' | 'dark';
    /** Taille du widget en dp. */
    width?: number;
    height?: number;
};

type Teintes = Record<keyof typeof PALETTES.light, ColorProp>;

const PADDING = 14;

const deux = (n: number) => String(n).padStart(2, '0');
const heure = (d: Date) => `${deux(d.getHours())}:${deux(d.getMinutes())}`;

/** Heure de la mesure, précédée de sa date si elle n'est pas du jour (date seule en petit). */
function moment(d: Date, etroit: boolean) {
    if (d.toDateString() === new Date().toDateString()) return heure(d);
    const date = `${deux(d.getDate())}/${deux(d.getMonth() + 1)}`;
    return etroit ? date : `${date} ${heure(d)}`;
}

const icone = (chemin: string, couleur: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${couleur}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${chemin}</svg>`;
const ACTUALISER = '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>';
const GOUTTE = '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>';

function courbeSvg(valeurs: number[], w: number, h: number, couleur: string) {
    const { min, max } = bornes(valeurs);
    const x = (i: number) => (2 + (i * (w - 6)) / (valeurs.length - 1)).toFixed(1);
    const y = (v: number) => (3 + (h - 6) * (max === min ? 0.5 : 1 - (v - min) / (max - min))).toFixed(1);
    const trace = valeurs.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('');
    const dernier = valeurs.length - 1;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
        + `<path d="${trace}L${x(dernier)} ${h}L${x(0)} ${h}Z" fill="${couleur}" fill-opacity="0.12"/>`
        + `<path d="${trace}" fill="none" stroke="${couleur}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`
        + `<circle cx="${x(dernier)}" cy="${y(valeurs[dernier])}" r="3" fill="${couleur}"/></svg>`;
}

export function PieceWidget({
    roomName, temperature, humidity, lastUpdate, courbe = [], horsLigne = false, enCours = false,
    message, theme = 'light', width = 160, height = 180,
}: PieceWidgetProps) {
    const c = PALETTES[theme];
    const p = c as Teintes;
    // Ce qui tient dépend de la hauteur laissée par le lanceur
    const avecBornes = height >= 140 && courbe.length > 0;
    const hauteurCourbe = height - 146;
    const avecCourbe = hauteurCourbe >= 22 && courbe.length > 1;
    const compact = height < 120;
    const ancien = horsLigne || (!!lastUpdate && Date.now() - lastUpdate.getTime() > STALE_AFTER_MS);
    const { min, max } = bornes(courbe);

    let etat = lastUpdate ? moment(lastUpdate, width < 140) : '';
    if (horsLigne) etat = width >= (etat.length > 5 ? 210 : 165) ? `hors ligne ${etat}` : etat;
    if (enCours) etat = 'actualisation…';

    return (
        <FlexWidget
            style={{
                height: 'match_parent',
                width: 'match_parent',
                backgroundColor: p.surface,
                borderRadius: 22,
                padding: compact ? 10 : PADDING,
                flexDirection: 'column',
                justifyContent: 'space-between',
            }}
            clickAction="OPEN_APP"
        >
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
                <FlexWidget style={{ flex: 1 }}>
                    <TextWidget
                        text={roomName}
                        maxLines={1}
                        truncate="END"
                        style={{ fontSize: 14, fontWeight: '600', color: p.ink }}
                    />
                </FlexWidget>
                <FlexWidget
                    style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: p.surface2, justifyContent: 'center', alignItems: 'center' }}
                    clickAction="REFRESH"
                    accessibilityLabel="Actualiser"
                >
                    <SvgWidget svg={icone(ACTUALISER, c.muted)} style={{ width: 15, height: 15 }} />
                </FlexWidget>
            </FlexWidget>

            {message ? (
                <TextWidget text={message} maxLines={3} style={{ fontSize: 13, color: p.muted }} />
            ) : (
                <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
                    <TextWidget
                        text={temperature != null ? `${fr(temperature)}°` : '–'}
                        style={{ fontSize: compact ? 30 : 42, fontWeight: '600', color: p.temp }}
                    />
                    {avecBornes && (
                        <TextWidget text={`min ${fr(min)}° · max ${fr(max)}°`} style={{ fontSize: 11, color: p.muted }} />
                    )}
                </FlexWidget>
            )}

            {!message && avecCourbe && (
                <SvgWidget
                    svg={courbeSvg(courbe, width - 2 * PADDING, hauteurCourbe, c.temp)}
                    style={{ width: width - 2 * PADDING, height: hauteurCourbe }}
                />
            )}

            {!message && (
                <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
                    <SvgWidget svg={icone(GOUTTE, c.hum)} style={{ width: 13, height: 13 }} />
                    <FlexWidget style={{ flex: 1, paddingLeft: 3 }}>
                        <TextWidget
                            text={humidity != null ? `${Math.round(humidity)} %` : '– %'}
                            maxLines={1}
                            style={{ fontSize: 13, fontWeight: '600', color: p.hum }}
                        />
                    </FlexWidget>
                    <TextWidget text={etat} style={{ fontSize: 11, color: ancien ? p.warn : p.muted }} />
                </FlexWidget>
            )}
        </FlexWidget>
    );
}
