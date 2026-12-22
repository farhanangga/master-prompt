import { Prompt } from '../models/prompt.model';

export const postPath = (p: Prompt) => `/dashboard/${p.author.toLowerCase()}/${p.id}`;
