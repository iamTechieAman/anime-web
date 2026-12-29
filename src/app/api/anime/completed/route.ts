import { animeListRoute } from '@/lib/catalog/metadata';
export async function GET(request:Request) { return animeListRoute(request,'completed'); }
