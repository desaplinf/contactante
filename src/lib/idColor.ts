export type Sex = 'mujer' | 'hombre' | 'no_definido';
export type Interest = 'mujeres' | 'hombres' | 'indistinto' | 'no_definido';

export type IdColor = 'rosa' | 'azul' | 'lila' | 'naranja' | 'rojo' | 'verde' | 'amarillo';

export const ID_COLOR_HEX: Record<IdColor, string> = {
  rosa: '#F06292',
  azul: '#1E88E5',
  lila: '#9575CD',
  naranja: '#FB8C00',
  rojo: '#E53935',
  verde: '#43A047',
  amarillo: '#FDD835',
};

/**
 * Color del ID contactante según sexo propio y sexo que le interesa.
 * Si el usuario oculta su orientación (botón ojo), se muestra amarillo.
 * Debe coincidir con la función SQL public.compute_id_color.
 */
export function computeIdColor(sex: Sex, interest: Interest, orientationVisible = true): IdColor {
  if (!orientationVisible || sex === 'no_definido' || interest === 'no_definido') return 'amarillo';
  if (sex === 'mujer') {
    if (interest === 'hombres') return 'rosa';
    if (interest === 'mujeres') return 'lila';
    return 'rojo';
  }
  if (interest === 'mujeres') return 'azul';
  if (interest === 'hombres') return 'naranja';
  return 'verde';
}
