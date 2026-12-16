import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';

export type PhotoMode = 'mostrar' | 'difuminar' | 'pixelar' | 'ocultar';

export const PHOTO_MODES: { value: PhotoMode; label: string }[] = [
  { value: 'mostrar', label: 'Mostrar' },
  { value: 'difuminar', label: 'Difuminar' },
  { value: 'pixelar', label: 'Pixelar' },
  { value: 'ocultar', label: 'Ocultar' },
];

const SIZE = 480;

async function render(uri: string, steps: number[]): Promise<{ uri: string; base64: string }> {
  // Cada paso es un ancho: reducir mucho y volver a ampliar pierde detalle.
  let ctx = ImageManipulator.manipulate(uri);
  for (const width of steps) ctx = ctx.resize({ width });
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  return { uri: out.uri, base64: out.base64 ?? '' };
}

/** Genera la foto normal y sus versiones difuminada y pixelada (en el móvil, sin coste de servidor). */
export async function buildPhotoVariants(uri: string) {
  const [original, blur, pixel] = await Promise.all([
    render(uri, [SIZE]),
    render(uri, [12, SIZE]),
    render(uri, [24, SIZE]),
  ]);
  return { original, blur, pixel };
}

export type PhotoVariants = Awaited<ReturnType<typeof buildPhotoVariants>>;

/** Sube las tres versiones a la carpeta privada del usuario. Devuelve la ruta de la original. */
export async function uploadPhotoVariants(userId: string, v: PhotoVariants): Promise<string> {
  const base = `${userId}/foto`;
  const files: [string, string][] = [
    [`${base}.jpg`, v.original.base64],
    [`${base}_blur.jpg`, v.blur.base64],
    [`${base}_pixel.jpg`, v.pixel.base64],
  ];
  for (const [path, b64] of files) {
    const { error } = await supabase.storage
      .from('photos')
      .upload(path, decode(b64), { contentType: 'image/jpeg', upsert: true });
    if (error) throw error;
  }
  return `${base}.jpg`;
}

/** URL temporal (1 hora) para ver una foto que la base de datos permite ver. */
export async function signedPhotoUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from('photos').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
