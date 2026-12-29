import { listRoute } from '@/lib/catalog/metadata';
export async function GET(request:Request) { return listRoute(request,'movie'); }
