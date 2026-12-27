export interface Prompt { id: number; title: string; category: string; author: string; likes: number; views: string; text: string; image: string; tools: string[]; language: string; days: number; description?: string; mine?: boolean; owner?: string; archived?: boolean; deleted?: boolean; created?: number; view?: CardView; tags?: string[]; }
// cara gambar dipotong di kartu: x dan y adalah object-position dalam persen
export interface CardView { fit: 'cover' | 'contain'; x: number; y: number; zoom?: number; }
