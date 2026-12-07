export type Names = { en: string; es: string };

export type GuessCountry = Names & {
  iso3: string;
  aliases: string[];
  lon: number;
  lat: number;
};

export type Difficulty = 1 | 2 | 3;

export type IndexEntry = {
  iso3: string;
  difficulty: Difficulty;
  hash: string;
};

export type City = {
  name: string;
  /** Spanish name, when it differs. */
  es?: string;
  lon: number;
  lat: number;
  capital: boolean;
};

export type LayerName =
  'rail' | 'highspeed' | 'water' | 'border' | 'neighbours';

export type CountryData = {
  iso3: string;
  name: Names;
  aliases: string[];
  fact: Names | null;
  centroid: [number, number];
  projection: {
    type: 'azimuthal' | 'conic';
    rotate: [number, number];
    parallels?: [number, number];
  };
  lengthKm: number;
  highSpeedKm: number;
  scale: number;
  layers: Record<LayerName, number[][]>;
  cities: City[];
};
