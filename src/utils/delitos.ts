/** Normaliza datos opcionales del registro para mostrarlos sin valores técnicos. */
export function textoDelito(valor: unknown): string | undefined {
  if (typeof valor !== 'string') return undefined;
  const limpio = valor.trim().replace(/\s+/g, ' ');
  if (
    !limpio ||
    ['null', 'undefined', 'nan', '—', '-'].includes(limpio.toLowerCase())
  ) {
    return undefined;
  }
  const minusculas = limpio.toLocaleLowerCase('es-PE');
  return minusculas.charAt(0).toLocaleUpperCase('es-PE') + minusculas.slice(1);
}

/** Formatea una fecha ISO y el turno en español, o la omite si no es válida. */
export function fechaDelito(fecha?: string, turno?: string): string | undefined {
  const coincidencia = fecha?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!coincidencia) return undefined;

  const [, anioTexto, mesTexto, diaTexto] = coincidencia;
  const anio = Number(anioTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  const fechaUtc = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fechaUtc.getUTCFullYear() !== anio ||
    fechaUtc.getUTCMonth() !== mes - 1 ||
    fechaUtc.getUTCDate() !== dia
  ) {
    return undefined;
  }

  const legible = new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(fechaUtc);
  const turnoLegible = turno?.trim().toLocaleLowerCase('es-PE');
  return `${legible}${turnoLegible ? `, ${turnoLegible}` : ''}`;
}

export function tipoViaDelito(valor: unknown): string | undefined {
  return textoDelito(valor);
}
