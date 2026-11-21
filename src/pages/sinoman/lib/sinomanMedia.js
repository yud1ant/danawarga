import { uploadImage } from '../../../lib/mediaUpload';

export async function uploadSinomanMemberPhoto(file) {
  const result = await uploadImage(file, {
    folder: 'sinoman/members',
    maxW: 1200,
    maxH: 1200,
    quality: 0.78,
  });

  return {
    ...result,
    photoUrl: result.url,
    photoThumbUrl: result.thumb_url,
  };
}

export async function uploadSinomanInventoryPhoto(file) {
  const result = await uploadImage(file, {
    folder: 'sinoman/inventory',
    maxW: 1400,
    maxH: 1400,
    quality: 0.78,
  });

  return {
    ...result,
    photoUrl: result.url,
    photoThumbUrl: result.thumb_url,
  };
}
