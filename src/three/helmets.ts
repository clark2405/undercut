/** The three main colours of a helmet and the design they are laid out in. */
export interface Helmet {
  colors: [base: string, second: string, third: string]
  design: number
}

/**
 * The colours each driver is known for, in a broad design with no logos. Drivers change their helmets
 * from race to race, so this is the look they come back to and not a copy of any one of them.
 */
const HELMETS: Record<string, Helmet> = {
  ALB: { colors: ['#f2f2ee', '#c81f2e', '#14213f'], design: 0 },
  ALO: { colors: ['#1550b4', '#ffd21a', '#10a095'], design: 2 },
  ANT: { colors: ['#eef0f2', '#11141c', '#2b5fd9'], design: 1 },
  BEA: { colors: ['#f2f2ee', '#2c66c9', '#e0483a'], design: 4 },
  BOR: { colors: ['#17813f', '#f4d21a', '#1f4fb8'], design: 2 },
  BOT: { colors: ['#1a4fc8', '#f2f2ee', '#10131c'], design: 0 },
  COL: { colors: ['#8ccdee', '#f4f4f0', '#f2c21a'], design: 0 },
  DOO: { colors: ['#1d63c8', '#f2f2ee', '#e98a1c'], design: 4 },
  GAS: { colors: ['#f1f1ee', '#1f5fd0', '#d8232e'], design: 4 },
  HAD: { colors: ['#f2f2ee', '#1f4fb8', '#d1202c'], design: 2 },
  HAM: { colors: ['#ffdf0a', '#d4182a', '#141519'], design: 1 },
  HUL: { colors: ['#16181c', '#d9e022', '#e8e8e8'], design: 2 },
  LAW: { colors: ['#f2f2ee', '#1f57c8', '#d1202c'], design: 4 },
  LEC: { colors: ['#cf1626', '#f4f4f0', '#111216'], design: 0 },
  LIN: { colors: ['#1f57c8', '#f0c81a', '#f2f2ee'], design: 2 },
  MAG: { colors: ['#f2f2ee', '#d1202c', '#15161a'], design: 0 },
  NOR: { colors: ['#d2ee0c', '#12161a', '#22b4c6'], design: 3 },
  OCO: { colors: ['#12151e', '#e0483a', '#f0f0f0'], design: 4 },
  PER: { colors: ['#f2f2ee', '#0d8a4b', '#cf1f2e'], design: 0 },
  PIA: { colors: ['#ff7d0a', '#18254a', '#f3f3f0'], design: 4 },
  RIC: { colors: ['#1d4fd0', '#ff5a1f', '#f4e04a'], design: 3 },
  RUS: { colors: ['#122250', '#e8e8ea', '#e0242b'], design: 2 },
  SAI: { colors: ['#c8102e', '#ffd21f', '#f5f5f0'], design: 0 },
  SAR: { colors: ['#14306e', '#f2f2ee', '#cf1f2e'], design: 4 },
  STR: { colors: ['#0f1216', '#cfd4d8', '#b7d331'], design: 1 },
  TSU: { colors: ['#f3f3f0', '#d1202c', '#1b2c6b'], design: 1 },
  VER: { colors: ['#d8352b', '#f3f3f0', '#14213f'], design: 4 },
  ZHO: { colors: ['#e0262c', '#f2d14a', '#f2f2ee'], design: 3 },
}

/** Someone who only drove a race or two gets the colours of the team. */
export const helmetOf = (code: string, base: string, trim: string): Helmet => HELMETS[code] ?? { colors: [base, trim, '#f2f2ee'], design: 0 }
