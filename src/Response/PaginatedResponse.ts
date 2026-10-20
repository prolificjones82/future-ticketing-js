export type PaginatedResponse<T> = {
    data: T[];
    currentpage: number;
    limit: number;
    total: number;
};
