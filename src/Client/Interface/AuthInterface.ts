import { TokenResponse } from '../../Response/Types/TokenResponse';

export interface AuthInterface {
    /**
     * Retrieve the current access token
     */
    getAccessToken(): Promise<string | null>;

    /**
     * Request a new access token
     */
    requestAccessToken(): Promise<TokenResponse>;

    /**
     * Generate Auth Headers
     */
    generateAuthHeaders(): void;
}
