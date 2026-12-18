// Addresses of profile photos and account logos. The version makes browsers fetch a new image after a change.
export const userPhotoUrl = (userId: string, updatedAt: Date) => `/api/photos/user/${userId}?v=${updatedAt.getTime()}`;
export const orgLogoUrl = (orgId: string, updatedAt: Date) => `/api/photos/org/${orgId}?v=${updatedAt.getTime()}`;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Largest stored image, after resizing in the browser. */
export const PHOTO_MAX_BYTES = 600 * 1024;
