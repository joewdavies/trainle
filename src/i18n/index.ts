// Trainle's own sentences; everything shared is in the kit. Keys are English.
import type { Translations } from '@joewdavies/minigame-kit';

type Row = [en: string, es: string, fr: string, de: string];

const rows: Row[] = [
  [
    'Trainle is a free daily geography game. Guess the mystery country from a map of its railways, in up to 6 tries.',
    'Trainle es un juego de geografía diario y gratuito. Adivina el país misterioso a partir de un mapa de sus ferrocarriles, en 6 intentos como máximo.',
    'Trainle est un jeu de géographie quotidien et gratuit. Devinez le pays mystère à partir d’une carte de ses voies ferrées, en 6 essais maximum.',
    'Trainle ist ein kostenloses tägliches Geografiespiel. Errate das gesuchte Land anhand einer Karte seiner Bahnstrecken, in höchstens 6 Versuchen.',
  ],
  [
    'You start with the railways alone. Each wrong guess adds something to the map, such as rivers and lakes, cities or the border, and shows how far away you are and in which direction.',
    'Empiezas solo con los ferrocarriles. Cada fallo añade algo al mapa, como ríos y lagos, ciudades o la frontera, y te muestra a qué distancia estás y en qué dirección.',
    'Vous commencez avec les seules voies ferrées. Chaque erreur ajoute un élément à la carte, comme les cours d’eau et les lacs, les villes ou la frontière, et indique à quelle distance vous êtes et dans quelle direction.',
    'Du beginnst nur mit den Bahnstrecken. Jeder falsche Versuch ergänzt etwas auf der Karte, zum Beispiel Flüsse und Seen, Städte oder die Grenze, und zeigt, wie weit du entfernt bist und in welcher Richtung das Ziel liegt.',
  ],
  [
    'Everyone gets the same country, and a new one arrives at midnight.',
    'Todos reciben el mismo país, y a medianoche llega uno nuevo.',
    'Tout le monde reçoit le même pays, et un nouveau arrive à minuit.',
    'Alle bekommen dasselbe Land, und um Mitternacht kommt ein neues.',
  ],
  [
    'Guess the country from its railways',
    'Adivina el país por sus ferrocarriles',
    'Devinez le pays grâce à ses voies ferrées',
    'Errate das Land anhand seiner Bahnstrecken',
  ],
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
