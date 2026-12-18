// Error domain yang framework-agnostic: service melempar ini, lapisan HTTP
// (API route Next.js sekarang, NestJS/Express kelak) menerjemahkannya ke status.
export class ServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type Actor = { id: number; nama: string; email: string; role: string };

export type PageParams = { page?: number; limit?: number };
export type Paged<T> = {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export function normalisasiPage(params: PageParams): { page: number; limit: number; offset: number } {
  const page = Math.max(1, Math.floor(params.page ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Math.floor(params.limit ?? 20) || 20));
  return { page, limit, offset: (page - 1) * limit };
}

export function buatPaged<T>(data: T[], total: number, page: number, limit: number): Paged<T> {
  return {
    data,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}
