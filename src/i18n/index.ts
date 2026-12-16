// Trainle's own sentences; everything shared is in the kit. Keys are English.
import type { Translations } from '@joewdavies/minigame-kit';

type Row = [en: string, es: string, fr: string, de: string];

const rows: Row[] = [
  [
    'You only see the railways of the mystery country. Thick coloured lines are high-speed railways.',
    'Solo ves los ferrocarriles del país misterioso. Las líneas gruesas de color son de alta velocidad.',
    'Vous ne voyez que les voies ferrées du pays mystère. Les lignes épaisses en couleur sont à grande vitesse.',
    'Du siehst nur die Bahnstrecken des gesuchten Landes. Dicke farbige Linien sind Hochgeschwindigkeitsstrecken.',
  ],
  [
    'After each guess, the map gains a layer, and you get feedback on distance, direction and proximity to the target.',
    'Tras cada intento, el mapa gana una capa y verás la distancia, la dirección y la cercanía al objetivo.',
    'Après chaque essai, la carte gagne une couche et vous obtenez la distance, la direction et la proximité de la cible.',
    'Nach jedem Versuch kommt eine Kartenebene hinzu, und du erfährst Entfernung, Richtung und Nähe zum Ziel.',
  ],
  [
    'Railways © OpenStreetMap contributors (ODbL). Boundaries and places: Natural Earth.',
    'Ferrocarriles © colaboradores de OpenStreetMap (ODbL). Fronteras y lugares: Natural Earth.',
    'Voies ferrées © les contributeurs d’OpenStreetMap (ODbL). Frontières et lieux : Natural Earth.',
    'Bahnstrecken © OpenStreetMap-Mitwirkende (ODbL). Grenzen und Orte: Natural Earth.',
  ],
  ['Hillshade: ', 'Relieve: ', 'Relief : ', 'Schummerung: '],
  [
    'Not affiliated with the Melbourne train-station game at trainle.fun.',
    'Sin relación con el juego de estaciones de tren de Melbourne en trainle.fun.',
    'Sans lien avec le jeu des gares de Melbourne sur trainle.fun.',
    'Ohne Verbindung zum Melbourner Bahnhofsspiel auf trainle.fun.',
  ],
  [
    'Borders shown do not imply any position on disputed territories.',
    'Las fronteras mostradas no implican ninguna posición sobre territorios en disputa.',
    'Les frontières affichées n’impliquent aucune position sur les territoires disputés.',
    'Die dargestellten Grenzen sind keine Stellungnahme zu umstrittenen Gebieten.',
  ],
  [
    'This site uses GoatCounter, a privacy-friendly analytics tool. It does not use cookies or collect personal data. It only collects anonymised usage statistics to understand overall traffic patterns. Your results stay in this browser.',
    'Este sitio usa GoatCounter, una herramienta de análisis respetuosa con la privacidad. No usa cookies ni recopila datos personales. Solo recopila estadísticas de uso anonimizadas para entender los patrones generales de tráfico. Tus resultados se quedan en este navegador.',
    'Ce site utilise GoatCounter, un outil d’analyse respectueux de la vie privée. Il n’utilise pas de cookies et ne collecte aucune donnée personnelle, uniquement des statistiques anonymisées sur la fréquentation. Vos résultats restent dans ce navigateur.',
    'Diese Website verwendet GoatCounter, ein datenschutzfreundliches Analysetool. Es nutzt keine Cookies und erhebt keine personenbezogenen Daten, sondern nur anonyme Nutzungsstatistiken zur Erkennung allgemeiner Besuchsmuster. Deine Ergebnisse bleiben in diesem Browser.',
  ],
  ['Railway lines', 'Líneas férreas', 'Lignes ferroviaires', 'Bahnstrecken'],
  ['High-speed', 'Alta velocidad', 'Grande vitesse', 'Hochgeschwindigkeit'],
  ['Railway', 'Ferrocarril', 'Voie ferrée', 'Bahn'],
  ['City', 'Ciudad', 'Ville', 'Stadt'],
  ['Capital', 'Capital', 'Capitale', 'Hauptstadt'],
  ['Fact', 'Dato', 'Le saviez-vous', 'Wissenswertes'],
  ['none', 'ninguna', 'aucune', 'keine'],
  [
    'Labelled railway map of the answer',
    'Mapa ferroviario rotulado de la respuesta',
    'Carte ferroviaire annotée de la réponse',
    'Beschriftete Bahnkarte der Lösung',
  ],
  [
    'Railway map of the mystery country. Showing:',
    'Mapa ferroviario del país misterioso. Se muestra:',
    'Carte ferroviaire du pays mystère. Affiché :',
    'Bahnkarte des gesuchten Landes. Zu sehen:',
  ],
  ['railway lines', 'líneas férreas', 'voies ferrées', 'Bahnstrecken'],
  ['lakes and rivers', 'lagos y ríos', 'lacs et fleuves', 'Seen und Flüsse'],
  ['major cities', 'principales ciudades', 'grandes villes', 'große Städte'],
  ['the capital', 'la capital', 'la capitale', 'die Hauptstadt'],
  ['the border', 'la frontera', 'la frontière', 'die Grenze'],
  ['neighbouring countries', 'países vecinos', 'pays voisins', 'Nachbarländer'],
  [
    'No other country nearby',
    'No hay otro país cerca',
    'Aucun autre pays à proximité',
    'Kein anderes Land in der Nähe',
  ],
  [
    'Use two fingers to move the map',
    'Usa dos dedos para mover el mapa',
    'Utilisez deux doigts pour déplacer la carte',
    'Bewege die Karte mit zwei Fingern',
  ],
  ['Full screen', 'Pantalla completa', 'Plein écran', 'Vollbild'],
  [
    'Exit full screen',
    'Salir de pantalla completa',
    'Quitter le plein écran',
    'Vollbild beenden',
  ],
  [
    'Full screen map',
    'Mapa a pantalla completa',
    'Carte en plein écran',
    'Karte im Vollbild',
  ],
  ['Zoom in', 'Acercar', 'Zoom avant', 'Vergrößern'],
  ['Zoom out', 'Alejar', 'Zoom arrière', 'Verkleinern'],
  [
    'Reset view',
    'Restablecer vista',
    'Réinitialiser la vue',
    'Ansicht zurücksetzen',
  ],
  [
    'The map data could not be loaded.',
    'No se han podido cargar los datos del mapa.',
    'Impossible de charger les données de la carte.',
    'Die Kartendaten konnten nicht geladen werden.',
  ],
  ['Try again', 'Reintentar', 'Réessayer', 'Erneut versuchen'],
  ['Loading…', 'Cargando…', 'Chargement…', 'Wird geladen…'],
];

const column = (index: 1 | 2 | 3) =>
  Object.fromEntries(rows.map((row) => [row[0], row[index]]));

export const translations: Translations = {
  es: column(1),
  fr: column(2),
  de: column(3),
};
