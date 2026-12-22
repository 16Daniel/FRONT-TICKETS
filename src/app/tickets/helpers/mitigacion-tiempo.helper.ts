import { Bitacora } from '../../shared/interfaces/bitacora.model';
import { Ticket } from '../models/ticket.model';

export interface PropuestaMitigacion {
  fechaFin: Date;
  etiquetaFecha: string;
}

export interface MitigacionMetricas {
  tieneDatosMitigacion: boolean;
  vencida: boolean;
  porcentaje: number;
  progresoVisual: number;
  colorArco: string;
  trackColor: string;
  badgeFill: string;
  badgeStroke: string;
  iconColor: string;
  fechaInicio: Date | null;
  fechaInicioTexto: string;
  fechaPropuestaTexto: string;
  transcurridoTexto: string;
  restanteTexto: string;
  vencidoTexto: string;
  estadoEtiqueta: string;
  tooltipTexto: string;
}

const COLORES_SIN_FECHA = {
  colorArco: '#F59E0B',
  trackColor: '#FEF3C7',
  badgeFill: '#FFFBEB',
  badgeStroke: '#FDE68A',
  iconColor: '#D97706',
};

/**
 * Calcula las métricas de progreso, estado y tiempos de mitigación a partir
 * de la última bitácora de tipo MITIGACION y el ticket asociado.
 */
export function calcularMetricasMitigacion(
  ultimaMitigacion: Bitacora | null | undefined,
  ticket: Ticket | null | undefined,
  convertirFecha: (fechaRaw: unknown) => Date | null,
  ahora: Date = new Date()
): MitigacionMetricas {
  if (!ultimaMitigacion) {
    return {
      tieneDatosMitigacion: false,
      vencida: false,
      porcentaje: 0,
      progresoVisual: 0,
      ...COLORES_SIN_FECHA,
      fechaInicio: null,
      fechaInicioTexto: '',
      fechaPropuestaTexto: '',
      transcurridoTexto: '',
      restanteTexto: '',
      vencidoTexto: '',
      estadoEtiqueta: 'Sin registro',
      tooltipTexto: '🛡️ En Mitigación\nSin información de mitigación registrada',
    };
  }

  const fechaInicio =
    extraerFecha(ultimaMitigacion.fechaCreacion, convertirFecha) ||
    extraerFecha(ticket?.fechaAtencion, convertirFecha) ||
    extraerFecha(ticket?.fecha, convertirFecha);

  const propuesta = extraerFechaPropuesta(ultimaMitigacion);

  if (!fechaInicio || !propuesta) {
    const fechaInicioTexto = fechaInicio ? formatearFechaHora(fechaInicio) : '';
    const inicioTxt = fechaInicioTexto ? `\n📅 Inicio: ${fechaInicioTexto}` : '';
    return {
      tieneDatosMitigacion: false,
      vencida: false,
      porcentaje: 0,
      progresoVisual: 0,
      ...COLORES_SIN_FECHA,
      fechaInicio,
      fechaInicioTexto,
      fechaPropuestaTexto: propuesta?.etiquetaFecha ?? '',
      transcurridoTexto: '',
      restanteTexto: '',
      vencidoTexto: '',
      estadoEtiqueta: 'Sin fecha propuesta válida',
      tooltipTexto: `🛡️ En Mitigación${inicioTxt}\nSin fecha propuesta válida`,
    };
  }

  const inicioMs = fechaInicio.getTime();
  const finMs = propuesta.fechaFin.getTime();
  const ahoraMs = ahora.getTime();

  const totalMs = finMs - inicioMs;
  const transcurridoMs = Math.max(0, ahoraMs - inicioMs);
  const vencida = ahoraMs > finMs;

  let porcentaje = 0;
  if (vencida || totalMs <= 0) {
    porcentaje = 100;
  } else {
    const ratio = transcurridoMs / totalMs;
    porcentaje = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  }

  const progresoVisual = vencida
    ? 1
    : Math.min(1, Math.max(0.06, porcentaje / 100));

  const colores = obtenerColoresEstado(vencida, porcentaje);
  const fechaInicioTexto = formatearFechaHora(fechaInicio);
  const fechaPropuestaTexto = propuesta.etiquetaFecha;
  const transcurridoTexto = formatearDuracionMitigacion(transcurridoMs);

  if (vencida) {
    const vencidoTexto = formatearDuracionMitigacion(ahoraMs - finMs);
    return {
      tieneDatosMitigacion: true,
      vencida: true,
      porcentaje,
      progresoVisual,
      ...colores,
      fechaInicio,
      fechaInicioTexto,
      fechaPropuestaTexto,
      transcurridoTexto,
      restanteTexto: '0m',
      vencidoTexto,
      estadoEtiqueta: 'Mitigación vencida',
      tooltipTexto:
        `⚠️ MITIGACIÓN VENCIDA\n` +
        `📅 Inicio: ${fechaInicioTexto}\n` +
        `🎯 Propuesta: ${fechaPropuestaTexto}\n` +
        `⏱️ Vencida hace: ${vencidoTexto}`,
    };
  }

  const restanteTexto = formatearDuracionMitigacion(Math.max(0, finMs - ahoraMs));
  return {
    tieneDatosMitigacion: true,
    vencida: false,
    porcentaje,
    progresoVisual,
    ...colores,
    fechaInicio,
    fechaInicioTexto,
    fechaPropuestaTexto,
    transcurridoTexto,
    restanteTexto,
    vencidoTexto: '',
    estadoEtiqueta: porcentaje >= 70 ? 'Próxima a vencer' : 'En tiempo',
    tooltipTexto:
      `🛡️ MITIGACIÓN (${porcentaje}%)\n` +
      `📅 Inicio: ${fechaInicioTexto}\n` +
      `🎯 Propuesta: ${fechaPropuestaTexto}\n` +
      `⏳ Restante: ${restanteTexto} (Transc.: ${transcurridoTexto})`,
  };
}

function obtenerColoresEstado(vencida: boolean, porcentaje: number) {
  if (vencida) {
    return {
      colorArco: '#EF4444',
      trackColor: '#FEE2E2',
      badgeFill: '#FFF1F2',
      badgeStroke: '#FECACA',
      iconColor: '#EF4444',
    };
  }
  if (porcentaje >= 70) {
    return {
      colorArco: '#F59E0B',
      trackColor: '#FEF3C7',
      badgeFill: '#FFFBEB',
      badgeStroke: '#FDE68A',
      iconColor: '#D97706',
    };
  }
  return {
    colorArco: '#10B981',
    trackColor: '#E2E8F0',
    badgeFill: '#FFFBEB',
    badgeStroke: '#FDE68A',
    iconColor: '#D97706',
  };
}

function extraerFechaPropuesta(mitigacion: Bitacora): PropuestaMitigacion | null {
  const record = mitigacion as unknown as Record<string, unknown>;
  const rawDirecta = record['fechaEstimada'] ?? record['fechaPropuesta'];

  if (rawDirecta) {
    const parsedDirecta = parsearTextoFechaPropuesta(String(rawDirecta));
    if (parsedDirecta) return parsedDirecta;
  }

  const contenido = String(mitigacion.contenido ?? '');
  if (!contenido) return null;

  const match = contenido.match(
    /Fecha\s*(?:Estimada|Propuesta)(?:<\/[^>]+>)?\s*:\s*(?:<\/[^>]+>\s*)*([^<\r\n]+)/i
  );
  if (!match || !match[1]) return null;

  return parsearTextoFechaPropuesta(match[1].trim());
}

function parsearTextoFechaPropuesta(texto: string): PropuestaMitigacion | null {
  const limpio = texto.replace(/&nbsp;/gi, ' ').trim();
  if (!limpio) return null;

  // Formato estándar de <input type="date">: YYYY-MM-DD
  const isoSoloFecha = limpio.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoSoloFecha) {
    const anio = Number(isoSoloFecha[1]);
    const mes = Number(isoSoloFecha[2]);
    const dia = Number(isoSoloFecha[3]);
    const fechaFin = new Date(anio, mes - 1, dia, 23, 59, 59, 999);
    if (!Number.isNaN(fechaFin.getTime())) {
      return {
        fechaFin,
        etiquetaFecha: `${isoSoloFecha[3]}/${isoSoloFecha[2]}/${isoSoloFecha[1]}`,
      };
    }
  }

  // Formato DD/MM/YYYY
  const latamFecha = limpio.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (latamFecha) {
    const dia = Number(latamFecha[1]);
    const mes = Number(latamFecha[2]);
    const anio = Number(latamFecha[3]);
    const fechaFin = new Date(anio, mes - 1, dia, 23, 59, 59, 999);
    if (!Number.isNaN(fechaFin.getTime())) {
      return {
        fechaFin,
        etiquetaFecha: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${anio}`,
      };
    }
  }

  const fechaGenerica = new Date(limpio);
  if (!Number.isNaN(fechaGenerica.getTime())) {
    return {
      fechaFin: fechaGenerica,
      etiquetaFecha: formatearSoloFecha(fechaGenerica),
    };
  }

  return null;
}

function extraerFecha(
  fechaRaw: unknown,
  convertirFecha: (raw: unknown) => Date | null
): Date | null {
  if (!fechaRaw) return null;
  try {
    const candidate = fechaRaw as { toDate?: () => Date };
    if (candidate.toDate && typeof candidate.toDate === 'function') {
      return candidate.toDate();
    }
    const d = convertirFecha(fechaRaw);
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  } catch {
    return null;
  }
}

function formatearDuracionMitigacion(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  if (totalMin < 60) {
    return `${totalMin}m`;
  }
  const totalHoras = Math.floor(totalMin / 60);
  const minRest = totalMin % 60;
  if (totalHoras < 24) {
    return minRest > 0 ? `${totalHoras}h ${minRest}m` : `${totalHoras}h`;
  }
  const dias = Math.floor(totalHoras / 24);
  const horasRest = totalHoras % 24;
  return horasRest > 0 ? `${dias}d ${horasRest}h` : `${dias}d`;
}

function formatearSoloFecha(fecha: Date): string {
  const d = String(fecha.getDate()).padStart(2, '0');
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const y = fecha.getFullYear();
  return `${d}/${m}/${y}`;
}

function formatearFechaHora(fecha: Date): string {
  const soloFecha = formatearSoloFecha(fecha);
  let horas = fecha.getHours();
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  const ampm = horas >= 12 ? 'PM' : 'AM';
  horas = horas % 12 || 12;
  return `${soloFecha} ${String(horas).padStart(2, '0')}:${minutos} ${ampm}`;
}
