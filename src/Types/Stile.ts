export type Stile = {
    /** null when the API sends no usable date */
    group_date: Date | null;
    scanner: string;
    scanned: number;
    child: number;
};
