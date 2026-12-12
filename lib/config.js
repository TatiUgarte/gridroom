// Configuración de la temporada y de los puntajes. Cambiá acá, no en la lógica.

export const SEASON = 2027;
export const TIMEZONE = 'America/Montevideo';

/** Puntos oficiales FIA por posición. */
export const POINTS = {
  race: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  sprint: [8, 7, 6, 5, 4, 3, 2, 1],
};

/** Duración estimada de cada sesión en minutos (para saber si está en curso). */
export const SESSION_MINUTES = { fp1: 60, fp2: 60, fp3: 60, sq: 45, sprint: 45, quali: 60, race: 120 };

export const SESSION_LABEL = {
  fp1: 'Libres 1', fp2: 'Libres 2', fp3: 'Libres 3',
  sq: 'Clasificación sprint', sprint: 'Sprint', quali: 'Clasificación', race: 'Carrera',
};

/** Pronóstico de temporada: puntos según cuántos puestos erraste (índice = diferencia). */
export const SEASON_SCORING = [5, 3, 1];

/** Pronósticos por Gran Premio. */
export const GP_SCORING = {
  pole: 3,
  winner: 5,
  podiumExact: 3, // por cada piloto en el puesto exacto del podio
  podiumAny: 1, // piloto en el podio pero en otro puesto
  safetyCar: 2,
};
