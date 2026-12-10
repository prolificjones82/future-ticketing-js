export type CustomerAddress = {
    id: number;
    account_id: number;
    /** Returned when getting a single address, not when listing */
    uuid?: string;
    address1: string;
    address2: string;
    address3: string;
    address4: string;
    address5: string;
    address6: string;
    postcode: string;
    country_id: number;
    country: string;
    country_iso: string;
    primary_address: number;
    phone: number;
    archived: number;
};
