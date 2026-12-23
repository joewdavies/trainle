export type Names = { en: string; es: string; fr: string; de: string };

export type GuessCountry = {
  iso3: string;
  en: string;
  es: string;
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
  /** Other languages, where they differ. */
  es?: string;
  fr?: string;
  de?: string;
  lon: number;
  lat: number;
  capital: boolean;
};

export type LayerName =
  'rail' | 'highspeed' | 'water' | 'border' | 'neighbours';

export type CountryData = {
  iso3: string;
  /** From the index, not the file: which version of the data this is. */
  hash?: string;
  name: { en: string; es: string };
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
