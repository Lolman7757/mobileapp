import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

export type PickedImage = { uri: string; mimeType: string };

export async function pickImage(aspect?: [number, number]): Promise<PickedImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: Boolean(aspect),
    aspect,
    quality: 0.7,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' };
}

/** Загружает картинку в папку пользователя и возвращает путь внутри бакета. */
export async function uploadImage(
  bucket: 'avatars' | 'certificates',
  userId: string,
  image: PickedImage,
): Promise<string> {
  const ext = image.mimeType.split('/')[1] ?? 'jpg';
  const path = `${userId}/${Date.now()}.${ext}`;
  const body = await (await fetch(image.uri)).arrayBuffer();
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, body, { contentType: image.mimeType, upsert: false });
  if (error) throw error;
  return path;
}

export function publicAvatarUrl(path: string): string {
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}
