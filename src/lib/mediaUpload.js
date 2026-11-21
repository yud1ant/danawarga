import { compressImage } from '../utils';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

/**
 * Uploads an image to Cloudinary after client-side compression.
 * 
 * @param {File} file - The file to upload.
 * @param {Object} options - Upload options.
 * @param {string} options.folder - Cloudinary folder (e.g., 'danawarga/gallery').
 * @param {number} [options.maxW=1200] - Max width for compression.
 * @param {number} [options.maxH=1200] - Max height for compression.
 * @param {number} [options.quality=0.8] - Compression quality (0 to 1).
 * @returns {Promise<Object>} - Metadata of the uploaded image.
 */
export async function uploadImage(file, options = {}) {
  const { 
    folder = 'danawarga/others', 
    maxW = 1200, 
    maxH = 1200, 
    quality = 0.8 
  } = options;

  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error('Cloudinary configuration is missing in .env');
  }

  try {
    // 1. Compress image locally to save bandwidth
    const base64 = await compressImage(file, maxW, maxH, quality);

    // 2. Prepare Form Data for Cloudinary
    const formData = new FormData();
    formData.append('file', base64);
    formData.append('upload_preset', UPLOAD_PRESET);
    formData.append('folder', folder);

    // 3. Upload to Cloudinary via REST API
    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to upload to Cloudinary');
    }

    const data = await response.json();

    // 4. Return standardized metadata
    // We generate a thumb_url using Cloudinary transformations
    // w_400,c_fill: width 400, fill crop
    const thumb_url = data.secure_url.replace('/upload/', '/upload/w_400,c_fill/');

    return {
      public_id: data.public_id,
      url: data.secure_url,
      thumb_url: thumb_url,
      width: data.width,
      height: data.height,
      bytes: data.bytes,
      format: data.format,
      uploaded_at: new Date().toISOString(),
    };
  } catch (error) {
    console.error('[Cloudinary Upload Error]', error);
    throw error;
  }
}

export async function uploadArchiveFile(file, options = {}) {
  const {
    folder = 'danawarga/archives',
    imageMaxW = 1200,
    imageMaxH = 1200,
    imageQuality = 0.72,
  } = options;

  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error('Cloudinary configuration is missing in .env');
  }

  const isImage = file.type?.startsWith('image/');
  const uploadPayload = isImage
    ? await compressImage(file, imageMaxW, imageMaxH, imageQuality)
    : file;

  const formData = new FormData();
  formData.append('file', uploadPayload);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', folder);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Failed to upload archive file');
  }

  const data = await response.json();
  return {
    public_id: data.public_id,
    url: data.secure_url,
    filename: file.name,
    bytes: data.bytes || file.size,
    format: data.format || file.name.split('.').pop()?.toLowerCase() || '',
    resource_type: data.resource_type || (isImage ? 'image' : 'raw'),
    content_type: file.type || '',
    width: data.width || null,
    height: data.height || null,
    uploaded_at: new Date().toISOString(),
  };
}
